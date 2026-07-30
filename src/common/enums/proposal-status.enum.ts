export enum ProposalStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  REJECTED = 'REJECTED',
  /** Người gửi tự thu hồi khi HR chưa xử lý */
  WITHDRAWN = 'WITHDRAWN',
}
