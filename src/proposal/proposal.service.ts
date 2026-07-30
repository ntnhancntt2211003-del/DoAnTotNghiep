import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateProposalDto } from './dto/create-proposal.dto';
import { UpdateProposalDto } from './dto/update-proposal.dto';
import { UpdateProposalStatusDto } from './dto/update-proposal-status.dto';
import { ForbiddenException, InternalServerException, NotFoundException, ValidationException } from '@/common/exceptions/app.exception';
import { ProposalStatus } from '@/common/enums/proposal-status.enum';
import {
  AUTHOR_EDITABLE_STATUS,
  AUTHOR_WITHDRAWABLE_STATUS,
  EXCLUDE_WITHDRAWN_FILTER,
} from './constants/proposal-rules.constant';

const INCLUDE_AUTHOR = { select: { id: true, fullName: true, userName: true, employeeCode: true, department: { select: { name: true } } } };

@Injectable()
export class ProposalService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateProposalDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { employeeCode: true } });
    if (!user?.employeeCode) {
      throw new ValidationException('Bạn chưa có mã nhân viên. Vui lòng cập nhật mã nhân viên trong trang cá nhân trước khi gửi đề xuất.');
    }

    try {
      return await this.prisma.proposal.create({
        data: { ...dto, userId, status: ProposalStatus.PENDING },
        include: { user: INCLUDE_AUTHOR },
      });
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  async findMy(userId: string) {
    return this.prisma.proposal.findMany({
      where: { userId }, orderBy: { createdAt: 'desc' },
    });
  }

  /** Người gửi sửa nội dung kiến nghị của mình khi HR chưa xử lý */
  async updateMine(id: string, userId: string, dto: UpdateProposalDto) {
    const proposal = await this.prisma.proposal.findUnique({ where: { id } });
    if (!proposal) throw new NotFoundException('Kiến nghị', id);
    if (proposal.userId !== userId) throw new ForbiddenException('Không có quyền sửa kiến nghị này');
    if (proposal.status !== AUTHOR_EDITABLE_STATUS) {
      throw new ValidationException('HR đã bắt đầu xử lý kiến nghị này nên không thể sửa nội dung.');
    }
    if (dto.title === undefined && dto.content === undefined) {
      throw new ValidationException('Không có nội dung nào cần cập nhật.');
    }

    try {
      return await this.prisma.proposal.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.content !== undefined && { content: dto.content }),
        },
      });
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  /** Người gửi thu hồi kiến nghị khi HR chưa xử lý */
  async withdraw(id: string, userId: string) {
    const proposal = await this.prisma.proposal.findUnique({ where: { id } });
    if (!proposal) throw new NotFoundException('Kiến nghị', id);
    if (proposal.userId !== userId) throw new ForbiddenException('Không có quyền thu hồi kiến nghị này');
    if (proposal.status !== AUTHOR_WITHDRAWABLE_STATUS) {
      throw new ValidationException('HR đã bắt đầu xử lý kiến nghị này nên không thể thu hồi.');
    }

    try {
      return await this.prisma.proposal.update({
        where: { id },
        data: { status: ProposalStatus.WITHDRAWN },
      });
    } catch (e: any) { throw new InternalServerException(e.message); }
  }

  async findAll(status?: string) {
    return this.prisma.proposal.findMany({
      // Không truyền status thì ẩn các kiến nghị đã bị người gửi thu hồi
      where: status ? { status } : EXCLUDE_WITHDRAWN_FILTER,
      orderBy: { createdAt: 'desc' },
      include: { user: INCLUDE_AUTHOR, resolvedBy: { select: { fullName: true, userName: true } } },
    });
  }

  async updateStatus(id: string, hrId: string, dto: UpdateProposalStatusDto) {
    try {
      const proposal = await this.prisma.proposal.findUnique({ where: { id } });
      if (!proposal) throw new NotFoundException('Kiến nghị', id);
      if (proposal.status === ProposalStatus.WITHDRAWN) {
        throw new ValidationException('Người gửi đã thu hồi kiến nghị này nên không thể cập nhật trạng thái.');
      }
      // WITHDRAWN chỉ do người gửi tự thu hồi, HR không được set trạng thái này
      if (dto.status === ProposalStatus.WITHDRAWN) {
        throw new ValidationException('Trạng thái thu hồi chỉ do người gửi tự thực hiện.');
      }
      return await this.prisma.proposal.update({
        where: { id },
        data: {
          status: dto.status, hrNote: dto.hrNote,
          resolvedById: [ProposalStatus.COMPLETED, ProposalStatus.REJECTED].includes(dto.status) ? hrId : undefined,
          resolvedAt: [ProposalStatus.COMPLETED, ProposalStatus.REJECTED].includes(dto.status) ? new Date() : undefined,
        },
      });
    } catch (e: any) {
      if (e instanceof NotFoundException || e instanceof ValidationException) throw e;
      throw new InternalServerException(e.message);
    }
  }
}
