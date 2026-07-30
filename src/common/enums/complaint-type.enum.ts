export enum ComplaintType {
  SALARY = 'SALARY',
  TIMEKEEPING = 'TIMEKEEPING',
  INSURANCE = 'INSURANCE',
  DISCIPLINE = 'DISCIPLINE',
  OTHER = 'OTHER',
}

export enum ComplaintStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
  /** Người gửi tự thu hồi khi HR chưa xử lý */
  WITHDRAWN = 'WITHDRAWN',
}
