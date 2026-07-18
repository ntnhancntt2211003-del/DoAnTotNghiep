import { apiClient } from './client'

export interface DepartmentUser {
  id: string
  fullName?: string
  userName: string
  employeeCode?: string
  email: string
  phone?: string
  startDate?: string
  avatarUrl?: string
  position?: { id: string; name: string }
  shift?: { id: string; name: string }
  role?: { roleName: string }
}

export interface Department {
  id: string
  name: string
  code: string
  description?: string
  managerId?: string
  _count?: { users: number }
  users?: DepartmentUser[]
  createdAt: string
  updatedAt: string
}

export interface CreateDepartmentDto {
  name: string
  code: string
  description?: string
  managerId?: string
}

export const departmentsApi = {
  getAll: () => apiClient.get<Department[]>('/departments'),
  getOne: (id: string) => apiClient.get<Department>(`/departments/${id}`),
  create: (data: CreateDepartmentDto) => apiClient.post<Department>('/departments', data),
  update: (id: string, data: Partial<CreateDepartmentDto>) => apiClient.patch<Department>(`/departments/${id}`, data),
  delete: (id: string) => apiClient.delete<Department>(`/departments/${id}`),
}
