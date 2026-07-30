// ============================================================
// PROPOSAL RULES CONSTANTS
// Quy tắc sửa / thu hồi kiến nghị và phạm vi hiển thị cho HR
// ============================================================

import { ProposalStatus } from '@/common/enums/proposal-status.enum';

/**
 * Kiến nghị người gửi đã thu hồi thì HR không cần xử lý nữa:
 * loại khỏi danh sách mặc định của HR.
 */
export const EXCLUDE_WITHDRAWN_FILTER = { status: { not: ProposalStatus.WITHDRAWN } };

/** Trạng thái duy nhất người gửi còn được sửa nội dung kiến nghị */
export const AUTHOR_EDITABLE_STATUS: string = ProposalStatus.PENDING;

/** Trạng thái duy nhất người gửi còn được thu hồi kiến nghị */
export const AUTHOR_WITHDRAWABLE_STATUS: string = ProposalStatus.PENDING;
