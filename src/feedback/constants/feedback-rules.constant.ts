// ============================================================
// FEEDBACK RULES CONSTANTS
// Quy tắc thu hồi / xóa phản hồi và phạm vi hiển thị cho HR
// ============================================================

import { FeedbackStatus } from '@/common/enums/feedback-status.enum';

/**
 * Phản hồi nhân viên đã thu hồi thì HR không cần xử lý nữa:
 * loại khỏi danh sách mặc định và mọi thống kê.
 */
export const EXCLUDE_WITHDRAWN_FILTER = { status: { not: FeedbackStatus.WITHDRAWN } };

/** Trạng thái duy nhất nhân viên còn được thu hồi phản hồi */
export const EMPLOYEE_WITHDRAWABLE_STATUS: string = FeedbackStatus.PENDING;

/** Các trạng thái nhân viên còn được tự xóa phản hồi của mình */
export const EMPLOYEE_DELETABLE_STATUSES: string[] = [
  FeedbackStatus.PENDING,
  FeedbackStatus.WITHDRAWN,
];

/** Thư mục lưu file đính kèm của một phản hồi trên storage */
export const feedbackAttachmentFolder = (feedbackId: string): string => `feedbacks/${feedbackId}`;
