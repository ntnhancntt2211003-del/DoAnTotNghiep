import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Megaphone, Pin, AlertCircle, Users, Gift, BookOpen, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { announcementApi, AnnouncementTypeLabel, type AnnouncementType, type Announcement } from '@/api/announcement'
import { getApiErrorMessage } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'

const TYPES: AnnouncementType[] = ['GENERAL', 'RECRUITMENT', 'BONUS', 'REGULATION', 'HOLIDAY', 'URGENT']
const EMPTY = { title: '', content: '', type: 'GENERAL' as AnnouncementType, isPinned: false }

const TYPE_COLORS: Record<AnnouncementType, string> = {
  GENERAL: 'bg-blue-500/10 text-blue-500',
  RECRUITMENT: 'bg-green-500/10 text-green-500',
  BONUS: 'bg-yellow-500/10 text-yellow-500',
  REGULATION: 'bg-purple-500/10 text-purple-500',
  HOLIDAY: 'bg-orange-500/10 text-orange-500',
  URGENT: 'bg-red-500/10 text-red-500',
}

const TYPE_ICONS: Record<AnnouncementType, React.ReactNode> = {
  GENERAL: <Megaphone className="h-3.5 w-3.5" />,
  RECRUITMENT: <Users className="h-3.5 w-3.5" />,
  BONUS: <Gift className="h-3.5 w-3.5" />,
  REGULATION: <BookOpen className="h-3.5 w-3.5" />,
  HOLIDAY: <Calendar className="h-3.5 w-3.5" />,
  URGENT: <AlertCircle className="h-3.5 w-3.5" />,
}

const CONTENT_MAX = 2000

const SkeletonRow = () => (
  <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 animate-pulse">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <div className="h-4 w-20 rounded-full bg-[hsl(var(--muted))]" />
        <div className="h-4 w-2/3 rounded bg-[hsl(var(--muted))]" />
        <div className="h-3 w-full rounded bg-[hsl(var(--muted))]" />
        <div className="h-3 w-1/4 rounded bg-[hsl(var(--muted))]" />
      </div>
      <div className="flex gap-1 shrink-0">
        <div className="h-7 w-7 rounded bg-[hsl(var(--muted))]" />
        <div className="h-7 w-7 rounded bg-[hsl(var(--muted))]" />
      </div>
    </div>
  </div>
)

const HrAnnouncementsPage: React.FC = () => {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null)

  const { data, isLoading } = useQuery({ queryKey: ['hr-announcements'], queryFn: () => announcementApi.getAll() })
  const announcements: Announcement[] = (data?.data as any)?.data ?? data?.data ?? []

  const createMut = useMutation({
    mutationFn: announcementApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hr-announcements'] }); setOpen(false); toast.success('Đăng thông báo thành công') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Đăng thất bại')),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => announcementApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hr-announcements'] }); setOpen(false); toast.success('Cập nhật thành công') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Cập nhật thất bại')),
  })
  const deleteMut = useMutation({
    mutationFn: announcementApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hr-announcements'] }); setDeleteTarget(null); toast.success('Đã xóa thông báo') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Xóa thất bại')),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true) }
  const openEdit = (a: Announcement) => {
    setEditing(a)
    setForm({ title: a.title, content: a.content, type: a.type, isPinned: a.isPinned })
    setOpen(true)
  }
  const handleSubmit = () => {
    if (!form.title.trim()) { toast.error('Vui lòng nhập tiêu đề'); return }
    if (form.title.trim().length < 3) { toast.error('Tiêu đề tối thiểu 3 ký tự'); return }
    if (!form.content.trim()) { toast.error('Vui lòng nhập nội dung'); return }
    if (form.content.trim().length < 10) { toast.error('Nội dung tối thiểu 10 ký tự'); return }
    if (editing) updateMut.mutate({ id: editing.id, data: form })
    else createMut.mutate(form)
  }

  const pinned = announcements.filter((a) => a.isPinned)
  const regular = announcements.filter((a) => !a.isPinned)
  const sorted = [...pinned, ...regular]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Quản lý Thông báo</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {isLoading ? 'Đang tải...' : `${announcements.length} thông báo${pinned.length > 0 ? ` · ${pinned.length} đang ghim` : ''}`}
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 cursor-pointer">
          <Plus className="h-4 w-4" /> Đăng thông báo
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <SkeletonRow key={i} />)}
        </div>
      ) : announcements.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-[hsl(var(--muted-foreground))] border border-dashed border-[hsl(var(--border))] rounded-xl">
          <div className="h-14 w-14 rounded-full bg-[hsl(var(--muted))] flex items-center justify-center mb-3">
            <Megaphone className="h-6 w-6 opacity-50" />
          </div>
          <p className="font-medium text-[hsl(var(--foreground))]">Chưa có thông báo nào</p>
          <p className="text-xs mt-1 mb-4">Tạo thông báo đầu tiên để thông tin đến toàn bộ nhân viên</p>
          <Button size="sm" onClick={openCreate} className="gap-1.5 cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> Đăng thông báo
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((a) => (
            <div
              key={a.id}
              className={`rounded-lg border p-4 transition-all duration-150 hover:shadow-sm ${
                a.isPinned
                  ? 'border-[hsl(var(--primary)/0.3)] bg-[hsl(var(--primary)/0.03)]'
                  : 'border-[hsl(var(--border))] bg-[hsl(var(--card))]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[a.type]}`}>
                      {TYPE_ICONS[a.type]}
                      {AnnouncementTypeLabel[a.type]}
                    </span>
                    {a.isPinned && (
                      <Badge variant="outline" className="text-xs gap-1 border-[hsl(var(--primary)/0.4)] text-[hsl(var(--primary))]">
                        <Pin className="h-2.5 w-2.5" /> Ghim
                      </Badge>
                    )}
                  </div>
                  <p className="font-medium truncate">{a.title}</p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1 line-clamp-1">{a.content}</p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1.5">
                    {new Date(a.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(a)}
                    className="p-1.5 rounded hover:bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors cursor-pointer"
                    title="Chỉnh sửa" aria-label="Chỉnh sửa"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(a)}
                    className="p-1.5 rounded hover:bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors cursor-pointer"
                    title="Xóa" aria-label="Xóa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Xác nhận xóa thông báo</DialogTitle></DialogHeader>
          <p className="text-sm text-[hsl(var(--muted-foreground))] py-2">
            Bạn có chắc muốn xóa thông báo{' '}
            <span className="font-medium text-[hsl(var(--foreground))]">"{deleteTarget?.title}"</span>?
            {' '}Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} className="cursor-pointer">Hủy</Button>
            <Button
              variant="destructive"
              disabled={deleteMut.isPending}
              onClick={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
              className="cursor-pointer"
            >
              {deleteMut.isPending ? 'Đang xóa...' : 'Xóa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Chỉnh sửa thông báo' : 'Đăng thông báo mới'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Tiêu đề <span className="text-[hsl(var(--destructive))]">*</span></Label>
              <Input
                placeholder="Tiêu đề thông báo"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={200}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Loại thông báo</Label>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setForm({ ...form, type: t })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                      form.type === t
                        ? 'bg-[hsl(var(--primary))] text-white border-[hsl(var(--primary))]'
                        : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary))]'
                    }`}>
                    {TYPE_ICONS[t]}
                    {AnnouncementTypeLabel[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Nội dung <span className="text-[hsl(var(--destructive))]">*</span></Label>
                <span className={`text-xs ${form.content.length > CONTENT_MAX * 0.9 ? 'text-[hsl(var(--destructive))]' : 'text-[hsl(var(--muted-foreground))]'}`}>
                  {form.content.length}/{CONTENT_MAX}
                </span>
              </div>
              <textarea
                className="w-full min-h-36 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] leading-relaxed"
                placeholder="Nội dung thông báo..."
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value.slice(0, CONTENT_MAX) })}
              />
            </div>

            <div className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                id="isPinned"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                className="cursor-pointer"
              />
              <label htmlFor="isPinned" className="text-sm flex items-center gap-1.5 cursor-pointer">
                <Pin className="h-3.5 w-3.5" /> Ghim thông báo lên đầu
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} className="cursor-pointer">Hủy</Button>
            <Button
              onClick={handleSubmit}
              disabled={createMut.isPending || updateMut.isPending}
              className="cursor-pointer"
            >
              {createMut.isPending || updateMut.isPending ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Đăng thông báo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default HrAnnouncementsPage
