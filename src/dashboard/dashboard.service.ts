import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { FeedbackStatus } from '@/common/enums/feedback-status.enum';
import { SentimentType } from '@/common/enums/sentiment.enum';
import { EXCLUDE_WITHDRAWN_FILTER } from '@/feedback/constants/feedback-rules.constant';
import { EXCLUDE_WITHDRAWN_FILTER as EXCLUDE_WITHDRAWN_PROPOSAL } from '@/proposal/constants/proposal-rules.constant';
import { EXCLUDE_WITHDRAWN_FILTER as EXCLUDE_WITHDRAWN_COMPLAINT } from '@/complaint/constants/complaint-rules.constant';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalEmployees, totalFeedbacks, totalSurveys, totalProposals, totalComplaints,
      pendingFeedbacks, pendingProposals, pendingComplaints,
      recentFeedbacks, recentAnnouncements,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.feedback.count({ where: EXCLUDE_WITHDRAWN_FILTER }),
      this.prisma.survey.count(),
      this.prisma.proposal.count({ where: EXCLUDE_WITHDRAWN_PROPOSAL }),
      this.prisma.complaint.count({ where: EXCLUDE_WITHDRAWN_COMPLAINT }),
      this.prisma.feedback.count({ where: { status: FeedbackStatus.PENDING } }),
      this.prisma.proposal.count({ where: { status: 'PENDING' } }),
      this.prisma.complaint.count({ where: { status: 'PENDING' } }),
      this.prisma.feedback.findMany({
        where: EXCLUDE_WITHDRAWN_FILTER,
        take: 5, orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, type: true, status: true, isAnonymous: true, createdAt: true, department: { select: { name: true } } },
      }),
      this.prisma.announcement.findMany({
        take: 5, orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        select: { id: true, title: true, type: true, isPinned: true, createdAt: true },
      }),
    ]);

    return {
      stats: { totalEmployees, totalFeedbacks, totalSurveys, totalProposals, totalComplaints },
      pending: { feedbacks: pendingFeedbacks, proposals: pendingProposals, complaints: pendingComplaints },
      recentFeedbacks,
      recentAnnouncements,
    };
  }

  // Xu hướng feedback theo tháng (6 tháng gần nhất)
  async getFeedbackTrend() {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      return { month: d.getMonth() + 1, year: d.getFullYear() };
    });

    const trend = await Promise.all(
      months.map(async ({ month, year }) => {
        const range = { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) };
        const [total, positive, negative, neutral] = await Promise.all([
          this.prisma.feedback.count({ where: { ...EXCLUDE_WITHDRAWN_FILTER, createdAt: range } }),
          this.prisma.feedback.count({ where: { ...EXCLUDE_WITHDRAWN_FILTER, sentiment: SentimentType.POSITIVE, createdAt: range } }),
          this.prisma.feedback.count({ where: { ...EXCLUDE_WITHDRAWN_FILTER, sentiment: SentimentType.NEGATIVE, createdAt: range } }),
          this.prisma.feedback.count({ where: { ...EXCLUDE_WITHDRAWN_FILTER, sentiment: SentimentType.NEUTRAL, createdAt: range } }),
        ]);
        return { label: `${month}/${year}`, month, year, total, positive, negative, neutral };
      }),
    );

    return trend;
  }

  // Phân bổ feedback theo loại
  async getFeedbackByType() {
    return this.prisma.feedback.groupBy({
      by: ['type'],
      _count: { id: true },
      where: EXCLUDE_WITHDRAWN_FILTER,
      orderBy: { _count: { id: 'desc' } },
    });
  }

  // Employee dashboard: thông tin cá nhân + thống kê
  async getEmployeeDashboard(userId: string) {
    const [myFeedbacks, mySurveys, myProposals, myComplaints, announcements] = await Promise.all([
      this.prisma.feedback.count({ where: { ...EXCLUDE_WITHDRAWN_FILTER, userId } }),
      this.prisma.surveyResponse.count({ where: { userId } }),
      this.prisma.proposal.count({ where: { ...EXCLUDE_WITHDRAWN_PROPOSAL, userId } }),
      this.prisma.complaint.count({ where: { ...EXCLUDE_WITHDRAWN_COMPLAINT, userId } }),
      this.prisma.announcement.findMany({
        take: 5, orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        select: { id: true, title: true, type: true, isPinned: true, createdAt: true },
      }),
    ]);

    const activeSurveys = await this.prisma.survey.findMany({
      where: { status: 'ACTIVE' },
      include: { _count: { select: { questions: true } } },
    });

    const respondedIds = await this.prisma.surveyResponse.findMany({
      where: { userId, surveyId: { in: activeSurveys.map((s) => s.id) } },
      select: { surveyId: true },
    });
    const respondedSet = new Set(respondedIds.map((r) => r.surveyId));

    return {
      stats: { myFeedbacks, mySurveys, myProposals, myComplaints },
      announcements,
      pendingSurveys: activeSurveys.filter((s) => !respondedSet.has(s.id)),
    };
  }
}
