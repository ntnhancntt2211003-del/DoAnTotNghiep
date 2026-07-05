import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Groq from 'groq-sdk';
import { PrismaService } from '@/prisma/prisma.service';
import { ChatHistoryItemDto } from './dto/chat.dto';
import { ProposalStatus } from '@/common/enums/proposal-status.enum';
import { SurveyStatus } from '@/common/enums/survey-status.enum';

@Injectable()
export class ChatbotService {
  private readonly client: Groq;
  private readonly model: string;
  private readonly logger = new Logger(ChatbotService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const apiKey = this.configService.get<string>('GROQ_API_KEY');
    if (!apiKey) throw new Error('GROQ_API_KEY is required');
    this.client = new Groq({ apiKey });
    this.model = this.configService.get<string>('GROQ_MODEL') || 'llama-3.3-70b-versatile';
  }

  private async getUserRole(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: { select: { roleName: true } } },
    });
    return user?.role?.roleName ?? null;
  }

  private fmt(date: Date) {
    return date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  }

  /** Chạy query, nếu lỗi trả về fallback và log warning */
  private async safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (e: any) {
      this.logger.warn(`[ChatbotContext] ${label} failed: ${e.message}`);
      return fallback;
    }
  }

  private async buildFullContext(isHrOrAdmin: boolean): Promise<string> {
    const now = new Date();
    const startOf30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // ── Chạy từng nhóm query độc lập, lỗi 1 nhóm không ảnh hưởng nhóm khác ──

    // Nhóm 1: Tổng quan & tổ chức
    const [totalUsers, activeUsers, pendingUsers, departments, positions, shifts] = await Promise.all([
      this.safe('totalUsers', () => this.prisma.user.count(), 0),
      this.safe('activeUsers', () => this.prisma.user.count({ where: { isActive: true } }), 0),
      this.safe('pendingUsers', () => this.prisma.user.findMany({
        where: { isActive: false },
        select: {
          fullName: true, userName: true, email: true, createdAt: true,
          role: { select: { roleName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }), []),
      this.safe('departments', () => this.prisma.department.findMany({
        select: { name: true, code: true, description: true, _count: { select: { users: true } } },
        orderBy: { name: 'asc' },
      }), []),
      this.safe('positions', () => this.prisma.position.findMany({
        select: { name: true, description: true, _count: { select: { users: true } } },
      }), []),
      this.safe('shifts', () => this.prisma.shift.findMany({
        select: { name: true, startTime: true, endTime: true, _count: { select: { users: true } } },
      }), []),
    ]);

    // Nhóm 2: Danh sách nhân viên (chỉ HR/Admin)
    const employees = isHrOrAdmin
      ? await this.safe('employees', () => this.prisma.user.findMany({
          where: { isActive: true },
          select: {
            fullName: true, userName: true, employeeCode: true, email: true, phone: true, startDate: true,
            role: { select: { roleName: true } },
            department: { select: { name: true } },
            position: { select: { name: true } },
            shift: { select: { name: true } },
          },
          orderBy: { fullName: 'asc' },
        }), [])
      : [];

    // Nhóm 3: Feedback
    const [feedbackByStatus, feedbackByType, feedbackBySentiment, recentFeedbacks] = await Promise.all([
      this.safe('feedbackByStatus', () =>
        this.prisma.feedback.groupBy({ by: ['status'], _count: { id: true } }), []),
      this.safe('feedbackByType', () =>
        this.prisma.feedback.groupBy({ by: ['type'], _count: { id: true }, where: { createdAt: { gte: startOf30Days } } }), []),
      this.safe('feedbackBySentiment', () =>
        this.prisma.feedback.groupBy({ by: ['sentiment'], _count: { id: true }, where: { createdAt: { gte: startOf30Days } } }), []),
      isHrOrAdmin
        ? this.safe('recentFeedbacks', () => this.prisma.feedback.findMany({
            orderBy: { createdAt: 'desc' }, take: 10,
            select: {
              type: true, title: true, status: true, isAnonymous: true, sentiment: true, createdAt: true,
              department: { select: { name: true } },
              user: { select: { fullName: true, userName: true, employeeCode: true } },
            },
          }), [])
        : Promise.resolve([]),
    ]);

    // Nhóm 4: Khảo sát
    const surveys = await this.safe('surveys', () => this.prisma.survey.findMany({
      select: {
        title: true, status: true, startDate: true, endDate: true,
        _count: { select: { responses: true, questions: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }), []);

    // Nhóm 5: Kiến nghị
    const [proposalByStatus, pendingProposals, recentProposals] = await Promise.all([
      this.safe('proposalByStatus', () =>
        this.prisma.proposal.groupBy({ by: ['status'], _count: { id: true } }), []),
      this.safe('pendingProposals', () => this.prisma.proposal.findMany({
        where: { status: ProposalStatus.PENDING },
        select: {
          title: true, content: true, createdAt: true,
          user: { select: { fullName: true, userName: true, employeeCode: true, department: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }), []),
      this.safe('recentProposals', () => this.prisma.proposal.findMany({
        where: { status: { not: ProposalStatus.PENDING } },
        select: { title: true, status: true, hrNote: true, resolvedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      }), []),
    ]);

    // Nhóm 6: Khiếu nại
    const [complaintByStatus, complaintByType, pendingComplaints] = await Promise.all([
      this.safe('complaintByStatus', () =>
        this.prisma.complaint.groupBy({ by: ['status'], _count: { id: true } }), []),
      this.safe('complaintByType', () =>
        this.prisma.complaint.groupBy({ by: ['type'], _count: { id: true } }), []),
      this.safe('pendingComplaints', () => this.prisma.complaint.findMany({
        where: { status: 'PENDING' },
        select: {
          type: true, title: true, createdAt: true,
          user: { select: { fullName: true, userName: true, employeeCode: true, department: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }), []),
    ]);

    // Nhóm 7: Thông báo + Q&A
    const [announcements, unansweredQna, answeredQna] = await Promise.all([
      this.safe('announcements', () => this.prisma.announcement.findMany({
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        take: 20,
        select: { title: true, content: true, type: true, isPinned: true, createdAt: true },
      }), []),
      this.safe('unansweredQna', () => this.prisma.qnA.findMany({
        where: { status: 'PENDING' },
        select: { question: true, category: true, createdAt: true, user: { select: { fullName: true, userName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }), []),
      this.safe('answeredQna', () => this.prisma.qnA.findMany({
        where: { status: 'ANSWERED', answers: { some: {} } },
        select: { question: true, category: true, answers: { select: { content: true }, orderBy: { createdAt: 'asc' }, take: 1 } },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      }), []),
    ]);

    // Nhóm 8: Đánh giá & Health Score
    const [evalCurrentMonth, healthScores] = await Promise.all([
      this.safe('evalCurrentMonth', () => this.prisma.workplaceEvaluation.aggregate({
        where: { month: currentMonth, year: currentYear },
        _avg: { averageScore: true, salaryScore: true, managementScore: true, colleagueScore: true, environmentScore: true, benefitScore: true, trainingScore: true },
        _count: { id: true },
      }), { _avg: {}, _count: { id: 0 } } as any),
      this.safe('healthScores', () => this.prisma.departmentHealthScore.findMany({
        where: { month: currentMonth, year: currentYear },
        include: { department: { select: { name: true } } },
        orderBy: { score: 'desc' },
      }), []),
    ]);

    // ── Build context string ──
    const lines: string[] = [];
    lines.push(`=== HỆ THỐNG QUẢN LÝ UMC ELECTRONICS VIETNAM ===`);
    lines.push(`Thời gian: ${this.fmt(now)} | Tháng: ${currentMonth}/${currentYear}\n`);

    lines.push(`[TỔNG QUAN]`);
    lines.push(`Tổng tài khoản: ${totalUsers} | Đang hoạt động: ${activeUsers} | Chờ duyệt: ${pendingUsers.length}`);
    lines.push(`Phòng ban: ${departments.length} | Chức vụ: ${positions.length} | Ca làm việc: ${shifts.length}`);

    lines.push(`\n[PHÒNG BAN]`);
    if (departments.length === 0) {
      lines.push('Chưa có dữ liệu');
    } else {
      departments.forEach((d) => lines.push(`- ${d.name} (${d.code}): ${d._count.users} nhân viên — ${d.description ?? ''}`));
    }

    lines.push(`\n[CHỨC VỤ]`);
    positions.forEach((p) => lines.push(`- ${p.name}: ${p._count.users} người`));

    lines.push(`\n[CA LÀM VIỆC]`);
    shifts.forEach((s) => lines.push(`- ${s.name} (${s.startTime}–${s.endTime}): ${s._count.users} nhân viên`));

    lines.push(`\n[TÀI KHOẢN CHỜ DUYỆT — ${pendingUsers.length} tài khoản]`);
    if (pendingUsers.length === 0) {
      lines.push('Không có tài khoản nào đang chờ duyệt.');
    } else {
      pendingUsers.forEach((u, i) =>
        lines.push(`${i + 1}. ${u.fullName || u.userName} | ${u.email} | Role: ${u.role?.roleName} | Đăng ký: ${this.fmt(u.createdAt)}`),
      );
    }

    if (isHrOrAdmin) {
      lines.push(`\n[NHÂN VIÊN ĐANG HOẠT ĐỘNG — ${employees.length} người]`);
      if (employees.length === 0) {
        lines.push('Chưa có dữ liệu');
      } else {
        employees.forEach((e, i) =>
          lines.push(
            `${i + 1}. ${e.fullName || e.userName} | Mã: ${e.employeeCode || 'chưa có'} | ${e.email} | SĐT: ${e.phone || 'chưa có'} | Phòng: ${e.department?.name || 'chưa gán'} | Chức vụ: ${e.position?.name || 'chưa gán'} | Ca: ${e.shift?.name || 'chưa gán'} | Role: ${e.role?.roleName}`,
          ),
        );
      }
    }

    lines.push(`\n[PHẢN HỒI — THỐNG KÊ]`);
    lines.push(`Trạng thái: ${feedbackByStatus.map((f) => `${f.status}: ${f._count.id}`).join(' | ') || 'chưa có'}`);
    lines.push(`Loại (30 ngày): ${feedbackByType.map((f) => `${f.type}: ${f._count.id}`).join(' | ') || 'chưa có'}`);
    lines.push(`Cảm xúc (30 ngày): ${feedbackBySentiment.map((f) => `${(f as any).sentiment || 'Chưa phân tích'}: ${f._count.id}`).join(' | ') || 'chưa có'}`);
    if (isHrOrAdmin && recentFeedbacks.length > 0) {
      lines.push(`Phản hồi gần nhất:`);
      (recentFeedbacks as any[]).forEach((f, i) => {
        const author = f.isAnonymous ? 'Ẩn danh' : `${f.user?.fullName || f.user?.userName} (${f.user?.employeeCode || 'chưa có mã'})`;
        lines.push(`${i + 1}. [${f.type}] "${f.title}" — ${author} | ${f.department?.name || '?'} | ${f.status} | ${(f as any).sentiment || 'chưa phân tích'} | ${this.fmt(f.createdAt)}`);
      });
    }

    lines.push(`\n[KHẢO SÁT]`);
    const active = surveys.filter((s) => s.status === SurveyStatus.ACTIVE);
    const draft = surveys.filter((s) => s.status === SurveyStatus.DRAFT);
    const closed = surveys.filter((s) => s.status === SurveyStatus.CLOSED);
    lines.push(`Đang diễn ra: ${active.length} | Nháp: ${draft.length} | Đã đóng: ${closed.length}`);
    active.forEach((s) => lines.push(`- [ACTIVE] "${s.title}": ${s._count.responses} lượt / ${s._count.questions} câu | HSD: ${s.endDate ? this.fmt(s.endDate) : 'N/A'}`));
    draft.forEach((s) => lines.push(`- [NHÁP] "${s.title}": ${s._count.questions} câu hỏi`));
    closed.slice(0, 5).forEach((s) => lines.push(`- [ĐÓNG] "${s.title}": ${s._count.responses} lượt`));

    lines.push(`\n[KIẾN NGHỊ]`);
    lines.push(`Thống kê: ${proposalByStatus.map((p) => `${p.status}: ${p._count.id}`).join(' | ') || 'chưa có'}`);
    lines.push(`Đang chờ xử lý: ${pendingProposals.length} kiến nghị`);
    if (pendingProposals.length === 0) {
      lines.push('- Không có kiến nghị nào chờ xử lý');
    } else {
      pendingProposals.forEach((p, i) => {
        const author = p.user
          ? `${p.user.fullName || p.user.userName} (${p.user.employeeCode || 'chưa có mã'}, phòng ${p.user.department?.name || '?'})`
          : 'Không rõ';
        lines.push(`${i + 1}. "${p.title}" — ${author} | ${this.fmt(p.createdAt)}`);
        lines.push(`   Nội dung: ${p.content.slice(0, 150)}${p.content.length > 150 ? '...' : ''}`);
      });
    }
    if (recentProposals.length > 0) {
      lines.push(`Đã xử lý gần đây:`);
      recentProposals.forEach((p) => lines.push(`- "${p.title}" → ${p.status}${p.hrNote ? ` (${p.hrNote})` : ''}`));
    }

    lines.push(`\n[KHIẾU NẠI]`);
    lines.push(`Trạng thái: ${complaintByStatus.map((c) => `${c.status}: ${c._count.id}`).join(' | ') || 'chưa có'}`);
    lines.push(`Theo loại: ${complaintByType.map((c) => `${c.type}: ${c._count.id}`).join(' | ') || 'chưa có'}`);
    lines.push(`Đang chờ: ${pendingComplaints.length} khiếu nại`);
    if (pendingComplaints.length > 0) {
      pendingComplaints.forEach((c, i) => {
        const author = c.user
          ? `${c.user.fullName || c.user.userName} (${c.user.employeeCode || 'chưa có mã'}, phòng ${c.user.department?.name || '?'})`
          : 'Không rõ';
        lines.push(`${i + 1}. [${c.type}] "${c.title}" — ${author} | ${this.fmt(c.createdAt)}`);
      });
    }

    lines.push(`\n[THÔNG BÁO NỘI BỘ — ${announcements.length} thông báo]`);
    (announcements as any[]).forEach((a) =>
      lines.push(`- ${a.isPinned ? '[GHIM] ' : ''}[${a.type}] "${a.title}"\n  ${a.content.slice(0, 250)}${a.content.length > 250 ? '...' : ''}`),
    );

    lines.push(`\n[HỎI ĐÁP]`);
    lines.push(`Chưa trả lời: ${unansweredQna.length} câu`);
    (unansweredQna as any[]).forEach((q, i) =>
      lines.push(`${i + 1}. [${q.category}] "${q.question}" — ${q.user?.fullName || q.user?.userName} | ${this.fmt(q.createdAt)}`),
    );
    lines.push(`Đã trả lời (${answeredQna.length} câu):`);
    (answeredQna as any[]).forEach((q) =>
      lines.push(`- Hỏi: ${q.question}\n  Đáp: ${q.answers[0]?.content?.slice(0, 200) ?? ''}`),
    );

    lines.push(`\n[ĐÁNH GIÁ MÔI TRƯỜNG — Tháng ${currentMonth}/${currentYear}]`);
    const evalCount = (evalCurrentMonth as any)?._count?.id ?? 0;
    if (evalCount === 0) {
      lines.push('Chưa có đánh giá nào trong tháng này.');
    } else {
      const avg = (evalCurrentMonth as any)._avg;
      lines.push(`Số lượt: ${evalCount} | Điểm TB: ${avg?.averageScore?.toFixed(2) ?? 'N/A'}/5`);
      lines.push(`Lương: ${avg?.salaryScore?.toFixed(2)} | Quản lý: ${avg?.managementScore?.toFixed(2)} | Đồng nghiệp: ${avg?.colleagueScore?.toFixed(2)} | Môi trường: ${avg?.environmentScore?.toFixed(2)} | Phúc lợi: ${avg?.benefitScore?.toFixed(2)} | Đào tạo: ${avg?.trainingScore?.toFixed(2)}`);
    }

    lines.push(`\n[ĐIỂM SỨC KHỎE PHÒNG BAN — Tháng ${currentMonth}/${currentYear}]`);
    if ((healthScores as any[]).length === 0) {
      lines.push('Chưa có dữ liệu tháng này.');
    } else {
      (healthScores as any[]).forEach((h) =>
        lines.push(`- ${h.department.name}: ${h.score.toFixed(1)}/100`),
      );
    }

    return lines.join('\n');
  }

  async chat(message: string, userId: string, history: ChatHistoryItemDto[] = []): Promise<string> {
    try {
      const roleName = await this.getUserRole(userId);
      const isHrOrAdmin = roleName === 'HR' || roleName === 'ADMIN';

      const context = await this.buildFullContext(isHrOrAdmin);
      this.logger.log(`[Chatbot] Context built (${context.length} chars) for role=${roleName}`);

      const systemPrompt = `Bạn là trợ lý AI tên "UMC AI" của hệ thống quản lý nhân sự UMC Electronics Vietnam.
Người dùng: ${roleName ?? 'EMPLOYEE'} — ${isHrOrAdmin ? 'có quyền xem toàn bộ dữ liệu' : 'chỉ xem thông tin công khai'}

${context}

QUY TẮC:
- Trả lời bằng tiếng Việt, ngắn gọn, chính xác
- Dựa HOÀN TOÀN vào dữ liệu trên để trả lời
- Nếu không có dữ liệu, nói rõ "Hệ thống chưa có dữ liệu về..."
- ${isHrOrAdmin ? 'Trả lời về mọi dữ liệu trong hệ thống' : 'Chỉ trả lời về thông báo, Q&A, chính sách công khai'}`;

      const response = await this.client.chat.completions.create({
        model: this.model,
        max_tokens: 1500,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: 'user', content: message },
        ],
      });

      return response.choices[0]?.message?.content ?? 'Không có phản hồi từ AI.';
    } catch (e: any) {
      this.logger.error(`Chatbot error: ${e.message}`);
      return 'Xin lỗi, tôi đang gặp sự cố kỹ thuật. Vui lòng thử lại sau.';
    }
  }
}
