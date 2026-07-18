import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Megaphone, AlertCircle, Users, Gift, BookOpen, Calendar, Clock, User } from 'lucide-react'
import { announcementApi, AnnouncementTypeLabel, type AnnouncementType } from '@/api/announcement'
import { Badge } from '@/components/ui/badge'

const TYPE_COLORS: Record<AnnouncementType, string> = {
  GENERAL: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  RECRUITMENT: 'bg-green-500/10 text-green-500 border-green-500/20',
  BONUS: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  REGULATION: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  HOLIDAY: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  URGENT: 'bg-red-500/10 text-red-500 border-red-500/20',
}

const TYPE_ICONS: Record<AnnouncementType, React.ReactNode> = {
  GENERAL: <Megaphone className="h-5 w-5" />,
  RECRUITMENT: <Users className="h-5 w-5" />,
  BONUS: <Gift className="h-5 w-5" />,
  REGULATION: <BookOpen className="h-5 w-5" />,
  HOLIDAY: <Calendar className="h-5 w-5" />,
  URGENT: <AlertCircle className="h-5 w-5" />,
}

function readTime(content: string): string {
  const words = content.trim().split(/\s+/).length
  const minutes = Math.max(1, Math.ceil(words / 200))
  return `${minutes} phút đọc`
}

const SkeletonDetail = () => (
  <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
    <div className="h-4 w-20 rounded bg-[hsl(var(--muted))]" />
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden">
      <div className="h-2 bg-[hsl(var(--muted))]" />
      <div className="p-6 space-y-4">
        <div className="h-5 w-24 rounded-full bg-[hsl(var(--muted))]" />
        <div className="h-8 w-3/4 rounded bg-[hsl(var(--muted))]" />
        <div className="flex gap-4">
          <div className="h-4 w-28 rounded bg-[hsl(var(--muted))]" />
          <div className="h-4 w-20 rounded bg-[hsl(var(--muted))]" />
        </div>
        <div className="border-t border-[hsl(var(--border))] pt-4 space-y-2">
          {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-4 rounded bg-[hsl(var(--muted))]" style={{ width: `${70 + Math.random() * 30}%` }} />)}
        </div>
      </div>
    </div>
  </div>
)

const AnnouncementDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    queryKey: ['announcement', id],
    queryFn: () => announcementApi.getOne(id!),
    enabled: !!id,
  })
  const ann = (data?.data as any)?.data ?? data?.data

  if (isLoading) return <SkeletonDetail />
  if (!ann) return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate('/announcements')} className="flex items-center gap-1.5 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors mb-6">
        <ChevronLeft className="h-4 w-4" /> Quay lại
      </button>
      <div className="flex flex-col items-center py-16 text-[hsl(var(--muted-foreground))]">
        <Megaphone className="h-12 w-12 mb-3 opacity-30" />
        <p className="font-medium">Không tìm thấy thông báo</p>
      </div>
    </div>
  )

  const annType = ann.type as AnnouncementType
  const typeColor = TYPE_COLORS[annType]

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/announcements')}
        className="flex items-center gap-1.5 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" /> Quay lại thông báo
      </button>

      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden shadow-sm">
        {/* Colored top bar */}
        <div className={`h-1.5 ${
          annType === 'URGENT' ? 'bg-red-500' :
          annType === 'RECRUITMENT' ? 'bg-green-500' :
          annType === 'BONUS' ? 'bg-yellow-500' :
          annType === 'REGULATION' ? 'bg-purple-500' :
          annType === 'HOLIDAY' ? 'bg-orange-500' :
          'bg-blue-500'
        }`} />

        <div className="p-6 space-y-4">
          {/* Type badge */}
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={`gap-1.5 text-xs border ${typeColor}`}>
              {TYPE_ICONS[annType]}
              {AnnouncementTypeLabel[annType]}
            </Badge>
            {ann.isPinned && (
              <Badge variant="outline" className="text-xs">Ghim</Badge>
            )}
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold leading-snug">{ann.title}</h1>

          {/* Meta */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[hsl(var(--muted-foreground))]">
            <span className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              {ann.author?.fullName ?? ann.author?.userName ?? 'Ẩn danh'}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {new Date(ann.createdAt).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </span>
            <span className="text-xs bg-[hsl(var(--muted))] px-2 py-0.5 rounded-full">
              {readTime(ann.content)}
            </span>
          </div>

          {/* Divider */}
          <div className="border-t border-[hsl(var(--border))]" />

          {/* Content */}
          <div className="text-sm leading-7 text-[hsl(var(--foreground))] space-y-3">
            {ann.content.split('\n').map((line: string, i: number) =>
              line.trim() ? <p key={i}>{line}</p> : <br key={i} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default AnnouncementDetailPage
