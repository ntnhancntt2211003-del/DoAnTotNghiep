import type { Notification } from '@/api/notifications'

/** Các loại thông báo — khớp với BE/src/common/enums/notification-type.enum.ts */
export const NotificationType = {
  ACCOUNT_APPROVED: 'ACCOUNT_APPROVED',
  SURVEY_PUBLISHED: 'SURVEY_PUBLISHED',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
  PROPOSAL_STATUS: 'PROPOSAL_STATUS',
  COMPLAINT_STATUS: 'COMPLAINT_STATUS',
  FEEDBACK_RESPONDED: 'FEEDBACK_RESPONDED',
  FEEDBACK_SUBMITTED: 'FEEDBACK_SUBMITTED',
  EMPLOYEE_REQUEST: 'EMPLOYEE_REQUEST',
} as const

export type NotificationTypeValue = (typeof NotificationType)[keyof typeof NotificationType]

/**
 * Route mặc định theo loại thông báo, dùng khi BE không gửi kèm `link`
 * (thông báo cũ trong DB, hoặc loại thông báo chưa set link).
 * EMPLOYEE_REQUEST không có ở đây vì nội dung nằm ngay trong thông báo,
 * không có trang đích → FE sẽ mở dialog xem chi tiết.
 */
const FALLBACK_ROUTES: Record<string, string> = {
  [NotificationType.ACCOUNT_APPROVED]: '/dashboard',
  [NotificationType.SURVEY_PUBLISHED]: '/surveys',
  [NotificationType.ANNOUNCEMENT]: '/announcements',
  [NotificationType.PROPOSAL_STATUS]: '/proposals',
  [NotificationType.COMPLAINT_STATUS]: '/complaints',
  [NotificationType.FEEDBACK_RESPONDED]: '/feedback',
  [NotificationType.FEEDBACK_SUBMITTED]: '/hr/feedbacks',
}

/**
 * Trả về đường dẫn cần chuyển hướng khi bấm vào một thông báo.
 * Ưu tiên `link` do BE gửi (trỏ đúng bản ghi, vd `/announcements/:id`),
 * nếu không có thì fallback về trang danh sách theo loại.
 * `null` nghĩa là không có trang đích.
 */
export function resolveNotificationLink(notification: Pick<Notification, 'type' | 'link'>): string | null {
  if (notification.link) return notification.link
  return FALLBACK_ROUTES[notification.type] ?? null
}
