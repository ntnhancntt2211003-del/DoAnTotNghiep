import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Megaphone, Pin, ChevronRight, AlertCircle, Users, Gift, BookOpen, Calendar } from 'lucide-react'
import { announcementApi, AnnouncementTypeLabel, type Announcement, type AnnouncementType } from '@/api/announcement'
import { Badge } from '@/components/ui/badge'

const TYPE_COLORS: Record<AnnouncementType, string> = {
  GENERAL: 'bg-blue-500/10 text-blue-500',
  RECRUITMENT: 'bg-green-500/10 text-green-500',
  BONUS: 'bg-yellow-500/10 text-yellow-500',
  REGULATION: 'bg-purple-500/10 text-purple-500',
  HOLIDAY: 'bg-orange-500/10 text-orange-500',
  URGENT: 'bg-red-500/10 text-red-500',
}

const TYPE_ICONS: Record<AnnouncementType, React.ReactNode> = {
  GENERAL: <Megaphone className="h-4 w-4" />,
  RECRUITMENT: <Users className="h-4 w-4" />,
  BONUS: <Gift className="h-4 w-4" />,
  REGULATION: <BookOpen className="h-4 w-4" />,
  HOLIDAY: <Calendar className="h-4 w-4" />,
  URGENT: <AlertCircle className="h-4 w-4" />,
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const days = Math.floor(diff / 86400000)
  if (days === 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  if (days < 7) return `${days} ngày trước`
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`
  if (days < 365) return `${Math.floor(days / 30)} tháng trước`
  return new Date(dateStr).toLocaleDateString('vi-VN')
}

const SkeletonCard = () => (
  <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 animate-pulse">
    <div className="flex items-start gap-3">
      <div className="h-9 w-9 rounded-lg bg-[hsl(var(--muted))] shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-16 rounded-full bg-[hsl(var(--muted))]" />
        <div className="h-4 w-3/4 rounded bg-[hsl(var(--muted))]" />
        <div className="h-3 w-full rounded bg-[hsl(var(--muted))]" />
        <div className="h-3 w-1/3 rounded bg-[hsl(var(--muted))]" />
      </div>
    </div>
  </div>
)

const AnnouncementCard = ({ a, pinned }: { a: Announcement; pinned?: boolean }) => (
  <Link to={`/announcements/${a.id}`}>
    <div className={`group rounded-lg border p-4 hover:shadow-md transition-all duration-200 cursor-pointer ${
      pinned
        ? 'border-2 border-[hsl(var(--primary)/0.4)] bg-[hsl(var(--primary)/0.04)] hover:border-[hsl(var(--primary)/0.6)]'
        : 'border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:bg-[hsl(var(--accent)/0.4)]'
    }`}>
      <div className="flex items-start gap-3">
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${TYPE_COLORS[a.type]}`}>
          {TYPE_ICONS[a.type]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[a.type]}`}>
              {AnnouncementTypeLabel[a.type]}
            </span>
            {pinned && (
              <Badge variant="outline" className="text-xs gap-1 border-[hsl(var(--primary)/0.5)] text-[hsl(var(--primary))]">
                <Pin className="h-2.5 w-2.5" /> Ghim
              </Badge>
            )}
          </div>
          <p className={`truncate ${pinned ? 'font-semibold' : 'font-medium'}`}>{a.title}</p>
          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1 line-clamp-2 leading-relaxed">
            {a.content}
          </p>
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              {a.author?.fullName ?? a.author?.userName} • {relativeTime(a.createdAt)}
            </p>
            <ChevronRight className="h-4 w-4 text-[hsl(var(--muted-foreground))] group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>
    </div>
  </Link>
)

const AnnouncementsPage: React.FC = () => {
  const [filter, setFilter] = useState<AnnouncementType | ''>('')

  const { data, isLoading } = useQuery({
    queryKey: ['announcements', filter],
    queryFn: () => announcementApi.getAll(filter || undefined),
  })
  const announcements: Announcement[] = (data?.data as any)?.data ?? data?.data ?? []

  const pinned = announcements.filter((a) => a.isPinned)
  const regular = announcements.filter((a) => !a.isPinned)

  const TYPES: { value: AnnouncementType | ''; label: string }[] = [
    { value: '', label: 'Tất cả' },
    ...Object.entries(AnnouncementTypeLabel).map(([v, l]) => ({ value: v as AnnouncementType, label: l })),
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Thông báo nội bộ</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">Thông tin từ phòng Nhân sự và Ban lãnh đạo</p>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilter(t.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-150 cursor-pointer ${
              filter === t.value
                ? 'bg-[hsl(var(--primary))] text-white border-[hsl(var(--primary))]'
                : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--foreground))]'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <SkeletonCard key={i} />)}
        </div>
      ) : announcements.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-[hsl(var(--muted-foreground))]">
          <div className="h-16 w-16 rounded-full bg-[hsl(var(--muted))] flex items-center justify-center mb-4">
            <Megaphone className="h-7 w-7 opacity-50" />
          </div>
          <p className="font-medium text-[hsl(var(--foreground))]">Chưa có thông báo nào</p>
          <p className="text-xs mt-1">{filter ? 'Thử chọn loại thông báo khác' : 'Hãy quay lại sau'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pinned.map((a) => <AnnouncementCard key={a.id} a={a} pinned />)}
          {regular.map((a) => <AnnouncementCard key={a.id} a={a} />)}
        </div>
      )}
    </div>
  )
}

export default AnnouncementsPage
