import { apiClient } from './client'

export const dashboardApi = {
  getOverview: () => apiClient.get<any>('/dashboard/overview'),
  getFeedbackTrend: () => apiClient.get<any[]>('/dashboard/feedback-trend'),
  getFeedbackByType: () => apiClient.get<any[]>('/dashboard/feedback-by-type'),
  getEmployeeDashboard: () => apiClient.get<any>('/dashboard/employee'),
}
