import { apiClient } from './client'

export type ProposalStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'WITHDRAWN'

export const ProposalStatusLabel: Record<ProposalStatus, string> = {
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang xử lý',
  COMPLETED: 'Hoàn thành',
  REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã thu hồi',
}

/** Người gửi chỉ sửa được kiến nghị khi HR chưa xử lý */
export const canEditProposal = (status: ProposalStatus): boolean => status === 'PENDING'

/** Người gửi chỉ thu hồi được kiến nghị khi HR chưa xử lý */
export const canWithdrawProposal = (status: ProposalStatus): boolean => status === 'PENDING'

export interface Proposal {
  id: string
  title: string
  content: string
  status: ProposalStatus
  hrNote?: string
  user?: { fullName: string; userName: string; employeeCode: string; department?: { name: string } }
  resolvedBy?: { fullName: string; userName: string }
  resolvedAt?: string
  createdAt: string
  updatedAt: string
}

export interface UpdateProposalPayload {
  title?: string
  content?: string
}

export const proposalApi = {
  submit: (data: { title: string; content: string }) => apiClient.post<Proposal>('/proposals', data),
  getMy: () => apiClient.get<Proposal[]>('/proposals/my'),
  update: (id: string, data: UpdateProposalPayload) => apiClient.patch<Proposal>(`/proposals/my/${id}`, data),
  withdraw: (id: string) => apiClient.patch<Proposal>(`/proposals/my/${id}/withdraw`),
  getAll: (status?: string) => apiClient.get<Proposal[]>('/proposals', { params: status ? { status } : undefined }),
  updateStatus: (id: string, data: { status: ProposalStatus; hrNote?: string }) =>
    apiClient.patch<Proposal>(`/proposals/${id}/status`, data),
}
