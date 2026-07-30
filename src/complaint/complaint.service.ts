import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { UpdateComplaintStatusDto } from './dto/update-complaint-status.dto';
import { ForbiddenException, InternalServerException, NotFoundException, ValidationException } from '@/common/exceptions/app.exception';
import { ComplaintStatus } from '@/common/enums/complaint-type.enum';
import {
  AUTHOR_DELETABLE_STATUSES,
  AUTHOR_WITHDRAWABLE_STATUS,
  EXCLUDE_WITHDRAWN_FILTER,
} from './constants/complaint-rules.constant';

const INCLUDE_AUTHOR = { select: { id: true, fullName: true, userName: true, employeeCode: true, department: { select: { name: true } } } };

@Injectable()
export class ComplaintService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateComplaintDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { employeeCode: true } });
    if (!user?.employeeCode) {
      throw new ValidationException('Bạn chưa có mã nhân viên. Vui lòng cập nhật mã nhân viên trong trang cá nhân trước khi gửi khiếu nại.');
    }

    try {
      return await this.prisma.complaint.create({
        data: { ...dto, userId, status: ComplaintStatus.PENDING },
        include: { user: INCLUDE_AUTHOR },
      });
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  async findMy(userId: string) {
    return this.prisma.complaint.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  /** Người gửi thu hồi khiếu nại khi HR chưa xử lý */
  async withdraw(id: string, userId: string) {
    const complaint = await this.prisma.complaint.findUnique({ where: { id } });
    if (!complaint) throw new NotFoundException('Khiếu nại', id);
    if (complaint.userId !== userId) throw new ForbiddenException('Không có quyền thu hồi khiếu nại này');
    if (complaint.status !== AUTHOR_WITHDRAWABLE_STATUS) {
      throw new ValidationException('HR đã bắt đầu xử lý khiếu nại này nên không thể thu hồi.');
    }

    try {
      return await this.prisma.complaint.update({
        where: { id },
        data: { status: ComplaintStatus.WITHDRAWN },
      });
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  /** Người gửi tự xóa khiếu nại khi HR chưa xử lý hoặc sau khi đã thu hồi */
  async remove(id: string, userId: string) {
    const complaint = await this.prisma.complaint.findUnique({ where: { id } });
    if (!complaint) throw new NotFoundException('Khiếu nại', id);
    if (complaint.userId !== userId) throw new ForbiddenException('Không có quyền xóa khiếu nại này');
    if (!AUTHOR_DELETABLE_STATUSES.includes(complaint.status)) {
      throw new ValidationException('HR đã bắt đầu xử lý khiếu nại này nên không thể xóa. Bạn chỉ xóa được khiếu nại chưa tiếp nhận hoặc đã thu hồi.');
    }

    try {
      await this.prisma.complaint.delete({ where: { id } });
      return { id: complaint.id };
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  async findAll(status?: string, type?: string) {
    const where: any = {};
    // Không truyền status thì ẩn các khiếu nại đã bị người gửi thu hồi
    if (status) where.status = status;
    else Object.assign(where, EXCLUDE_WITHDRAWN_FILTER);
    if (type) where.type = type;
    return this.prisma.complaint.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { user: INCLUDE_AUTHOR, resolvedBy: { select: { fullName: true, userName: true } } },
    });
  }

  async updateStatus(id: string, hrId: string, dto: UpdateComplaintStatusDto) {
    try {
      const complaint = await this.prisma.complaint.findUnique({ where: { id } });
      if (!complaint) throw new NotFoundException('Khiếu nại', id);
      if (complaint.status === ComplaintStatus.WITHDRAWN) {
        throw new ValidationException('Người gửi đã thu hồi khiếu nại này nên không thể cập nhật trạng thái.');
      }
      // WITHDRAWN chỉ do người gửi tự thu hồi, HR không được set trạng thái này
      if (dto.status === ComplaintStatus.WITHDRAWN) {
        throw new ValidationException('Trạng thái thu hồi chỉ do người gửi tự thực hiện.');
      }
      return await this.prisma.complaint.update({
        where: { id },
        data: {
          status: dto.status, hrNote: dto.hrNote,
          resolvedById: [ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED].includes(dto.status) ? hrId : undefined,
          resolvedAt: [ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED].includes(dto.status) ? new Date() : undefined,
        },
      });
    } catch (e: any) {
      if (e instanceof NotFoundException || e instanceof ValidationException) throw e;
      throw new InternalServerException(e.message);
    }
  }
}
