// ============================================================
// COMPLAINT RULES CONSTANTS
// Quy tắc thu hồi / xóa khiếu nại và phạm vi hiển thị cho HR
// ============================================================

import { ComplaintStatus } from '@/common/enums/complaint-type.enum';

/**
 * Khiếu nại người gửi đã thu hồi thì HR không cần xử lý nữa:
 * loại khỏi danh sách mặc định của HR.
 */
export const EXCLUDE_WITHDRAWN_FILTER = { status: { not: ComplaintStatus.WITHDRAWN } };

/** Trạng thái duy nhất người gửi còn được thu hồi khiếu nại */
export const AUTHOR_WITHDRAWABLE_STATUS: string = ComplaintStatus.PENDING;

/** Các trạng thái người gửi còn được tự xóa khiếu nại của mình */
export const AUTHOR_DELETABLE_STATUSES: string[] = [
  ComplaintStatus.PENDING,
  ComplaintStatus.WITHDRAWN,
];
