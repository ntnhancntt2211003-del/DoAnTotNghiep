import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronLeft, Building2, Users, Briefcase, Clock,
  Mail, Phone, Calendar, Search, UserCircle2,
} from 'lucide-react'
import { departmentsApi, type DepartmentUser } from '@/api/departments'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getInitials } from '@/lib/utils'

const ROLE_COLORS: Record<string, string> = {
  ADMIN: 'bg-red-500/10 text-red-500',
  HR: 'bg-purple-500/10 text-purple-500',
  EMPLOYEE: 'bg-blue-500/10 text-blue-500',
}

const SkeletonCard = () => (
  <div className="flex items-center gap-3 p-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] animate-pulse">
    <div className="h-10 w-10 rounded-full bg-[hsl(var(--muted))] shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="h-4 w-1/3 rounded bg-[hsl(var(--muted))]" />
      <div className="h-3 w-1/2 rounded bg-[hsl(var(--muted))]" />
    </div>
    <div className="h-5 w-16 rounded-full bg-[hsl(var(--muted))]" />
  </div>
)

const DepartmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['department', id],
    queryFn: () => departmentsApi.getOne(id!),
    enabled: !!id,
  })
  const dept = (data?.data as any)?.data ?? data?.data

  if (isLoading) return (
    <div className="space-y-6">
      <div className="h-4 w-24 rounded bg-[hsl(var(--muted))] animate-pulse" />
      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 animate-pulse space-y-3">
        <div className="h-6 w-48 rounded bg-[hsl(var(--muted))]" />
        <div className="h-4 w-64 rounded bg-[hsl(var(--muted))]" />
      </div>
      <div className="space-y-2">{[1,2,3,4].map(i => <SkeletonCard key={i} />)}</div>
    </div>
  )

  if (!dept) return (
    <div className="space-y-4">
      <button onClick={() => navigate('/admin/departments')} className="flex items-center gap-1.5 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors cursor-pointer">
        <ChevronLeft className="h-4 w-4" /> Quay lại
      </button>
      <div className="flex flex-col items-center py-16 text-[hsl(var(--muted-foreground))]">
        <Building2 className="h-12 w-12 mb-3 opacity-30" />
        <p className="font-medium">Không tìm thấy phòng ban</p>
      </div>
    </div>
  )

  const users: DepartmentUser[] = dept.users ?? []
  const filtered = users.filter((u) => {
    const q = search.toLowerCase()
    return (
      (u.fullName ?? u.userName).toLowerCase().includes(q) ||
      (u.employeeCode ?? '').toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.position?.name ?? '').toLowerCase().includes(q)
    )
  })

  // Stats
  const positionGroups = users.reduce<Record<string, number>>((acc, u) => {
    const pos = u.position?.name ?? 'Chưa gán'
    acc[pos] = (acc[pos] ?? 0) + 1
    return acc
  }, {})
  const shiftGroups = users.reduce<Record<string, number>>((acc, u) => {
    const shift = u.shift?.name ?? 'Chưa gán'
    acc[shift] = (acc[shift] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Back */}
      <button
        onClick={() => navigate('/admin/departments')}
        className="flex items-center gap-1.5 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" /> Danh sách phòng ban
      </button>

      {/* Header card */}
      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden">
        <div className="h-1.5 bg-[hsl(var(--primary))]" />
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-xl bg-[hsl(var(--primary)/0.1)] flex items-center justify-center shrink-0">
              <Building2 className="h-7 w-7 text-[hsl(var(--primary))]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold">{dept.name}</h1>
                <Badge variant="outline" className="font-mono text-xs">{dept.code}</Badge>
              </div>
              {dept.description && (
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">{dept.description}</p>
              )}
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <div className="rounded-lg bg-[hsl(var(--secondary))] p-3 text-center">
              <p className="text-2xl font-bold text-[hsl(var(--primary))]">{users.length}</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 flex items-center justify-center gap-1">
                <Users className="h-3 w-3" /> Nhân viên
              </p>
            </div>
            <div className="rounded-lg bg-[hsl(var(--secondary))] p-3 text-center">
              <p className="text-2xl font-bold text-[hsl(var(--primary))]">{Object.keys(positionGroups).filter(k => k !== 'Chưa gán').length}</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 flex items-center justify-center gap-1">
                <Briefcase className="h-3 w-3" /> Chức vụ
              </p>
            </div>
            <div className="rounded-lg bg-[hsl(var(--secondary))] p-3 text-center">
              <p className="text-2xl font-bold text-[hsl(var(--primary))]">{Object.keys(shiftGroups).filter(k => k !== 'Chưa gán').length}</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 flex items-center justify-center gap-1">
                <Clock className="h-3 w-3" /> Ca làm việc
              </p>
            </div>
            <div className="rounded-lg bg-[hsl(var(--secondary))] p-3 text-center">
              <p className="text-2xl font-bold text-[hsl(var(--primary))]">
                {users.filter(u => u.startDate && new Date(u.startDate) >= new Date(Date.now() - 30*24*60*60*1000)).length}
              </p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 flex items-center justify-center gap-1">
                <Calendar className="h-3 w-3" /> Mới 30 ngày
              </p>
            </div>
          </div>

          {/* Position breakdown */}
          {Object.keys(positionGroups).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(positionGroups).map(([pos, count]) => (
                <span key={pos} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]">
                  <Briefcase className="h-3 w-3" />
                  {pos}: <span className="font-semibold text-[hsl(var(--foreground))]">{count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Employee list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-[hsl(var(--foreground))]">
            Danh sách nhân viên
            {search && <span className="text-sm font-normal text-[hsl(var(--muted-foreground))] ml-2">({filtered.length}/{users.length})</span>}
          </h2>
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[hsl(var(--muted-foreground))]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, mã, chức vụ..."
              className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.3)]"
            />
          </div>
        </div>

        {users.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-[hsl(var(--muted-foreground))] border border-dashed border-[hsl(var(--border))] rounded-xl">
            <UserCircle2 className="h-12 w-12 mb-3 opacity-30" />
            <p className="font-medium">Chưa có nhân viên nào</p>
            <p className="text-xs mt-1">Phân công nhân viên vào phòng ban tại trang Quản lý nhân viên</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-[hsl(var(--muted-foreground))]">
            <Search className="h-8 w-8 mb-2 opacity-30" />
            <p className="text-sm">Không tìm thấy kết quả cho "{search}"</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:bg-[hsl(var(--accent)/0.4)] transition-colors"
              >
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarImage src={u.avatarUrl} />
                  <AvatarFallback className="text-xs bg-[hsl(var(--primary))] text-white font-bold">
                    {getInitials(u.fullName || u.userName)}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm truncate">{u.fullName || u.userName}</p>
                    {u.employeeCode && (
                      <span className="text-xs text-[hsl(var(--muted-foreground))] font-mono">#{u.employeeCode}</span>
                    )}
                    {u.role?.roleName && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${ROLE_COLORS[u.role.roleName] ?? 'bg-gray-500/10 text-gray-500'}`}>
                        {u.role.roleName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {u.position?.name && (
                      <span className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
                        <Briefcase className="h-3 w-3" /> {u.position.name}
                      </span>
                    )}
                    {u.shift?.name && (
                      <span className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
                        <Clock className="h-3 w-3" /> {u.shift.name}
                      </span>
                    )}
                    {u.email && (
                      <span className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
                        <Mail className="h-3 w-3" /> {u.email}
                      </span>
                    )}
                    {u.phone && (
                      <span className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
                        <Phone className="h-3 w-3" /> {u.phone}
                      </span>
                    )}
                  </div>
                </div>

                {u.startDate && (
                  <div className="text-right shrink-0 hidden sm:block">
                    <p className="text-[10px] text-[hsl(var(--muted-foreground))]">Ngày vào</p>
                    <p className="text-xs font-medium">{new Date(u.startDate).toLocaleDateString('vi-VN')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default DepartmentDetailPage
