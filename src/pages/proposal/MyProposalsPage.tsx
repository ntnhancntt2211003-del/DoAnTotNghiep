import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Star, Plus, Pencil, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  proposalApi, ProposalStatusLabel, canEditProposal, canWithdrawProposal,
  type Proposal, type ProposalStatus,
} from '@/api/proposal'
import { getApiErrorMessage } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

const statusVariant: Record<ProposalStatus, 'default' | 'warning' | 'success' | 'destructive' | 'outline'> = {
  PENDING: 'warning', IN_PROGRESS: 'default', COMPLETED: 'success', REJECTED: 'destructive', WITHDRAWN: 'outline',
}

const MIN_TITLE_LENGTH = 5

const MyProposalsPage: React.FC = () => {
  const qc = useQueryClient()
  const [editTarget, setEditTarget] = useState<Proposal | null>(null)
  const [withdrawTarget, setWithdrawTarget] = useState<Proposal | null>(null)
  const [form, setForm] = useState({ title: '', content: '' })

  const { data, isLoading } = useQuery({ queryKey: ['my-proposals'], queryFn: proposalApi.getMy })
  const proposals: Proposal[] = (data?.data as any)?.data ?? data?.data ?? []

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['my-proposals'] })
    // Số kiến nghị trên dashboard cá nhân cũng đổi theo
    qc.invalidateQueries({ queryKey: ['employee-dashboard'] })
  }

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { title: string; content: string } }) =>
      proposalApi.update(id, data),
    onSuccess: () => { invalidate(); setEditTarget(null); toast.success('Đã cập nhật kiến nghị') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Cập nhật thất bại')),
  })

  const withdrawMut = useMutation({
    mutationFn: (id: string) => proposalApi.withdraw(id),
    onSuccess: () => { invalidate(); setWithdrawTarget(null); toast.success('Đã thu hồi kiến nghị') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Thu hồi thất bại')),
  })

  const openEdit = (p: Proposal) => {
    setEditTarget(p)
    setForm({ title: p.title, content: p.content })
  }

  const handleUpdate = () => {
    if (!editTarget) return
    if (form.title.trim().length < MIN_TITLE_LENGTH) { toast.error(`Tiêu đề tối thiểu ${MIN_TITLE_LENGTH} ký tự`); return }
    if (!form.content.trim()) { toast.error('Vui lòng nhập nội dung'); return }
    updateMut.mutate({ id: editTarget.id, data: { title: form.title, content: form.content } })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kiến nghị & Đề xuất</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">Theo dõi tiến độ xử lý kiến nghị</p>
        </div>
        <Button asChild className="gap-2"><Link to="/proposals/submit"><Plus className="h-4 w-4" /> Gửi kiến nghị</Link></Button>
      </div>

      {isLoading ? <div className="text-center py-12 text-[hsl(var(--muted-foreground))]">Đang tải...</div>
        : proposals.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12 text-[hsl(var(--muted-foreground))]">
            <Star className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Chưa có kiến nghị nào</p>
            <Button asChild className="mt-4" size="sm"><Link to="/proposals/submit">Gửi kiến nghị đầu tiên</Link></Button>
          </CardContent></Card>
        ) : (
          <div className="space-y-3">
            {proposals.map((p) => (
              <Card key={p.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{p.title}</p>
                      <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-2">{p.content}</p>
                      <p className="text-xs text-[hsl(var(--muted-foreground))] mt-2">{new Date(p.createdAt).toLocaleDateString('vi-VN')}</p>
                      {p.hrNote && <p className="text-xs mt-2 p-2 rounded bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]">HR: {p.hrNote}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant={statusVariant[p.status]}>{ProposalStatusLabel[p.status]}</Badge>
                      {(canEditProposal(p.status) || canWithdrawProposal(p.status)) && (
                        <div className="flex gap-1">
                          {canEditProposal(p.status) && (
                            <Button size="sm" variant="outline" className="gap-1" onClick={() => openEdit(p)}>
                              <Pencil className="h-3.5 w-3.5" /> Sửa
                            </Button>
                          )}
                          {canWithdrawProposal(p.status) && (
                            <Button size="sm" variant="outline" className="gap-1" onClick={() => setWithdrawTarget(p)}>
                              <Undo2 className="h-3.5 w-3.5" /> Thu hồi
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

      {/* Sửa kiến nghị — chỉ khi HR chưa xử lý */}
      <Dialog open={!!editTarget} onOpenChange={(v) => { if (!v) setEditTarget(null) }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Sửa kiến nghị</DialogTitle>
            <DialogDescription>
              Chỉ sửa được khi HR chưa tiếp nhận. Sau khi HR bắt đầu xử lý, nội dung sẽ được giữ nguyên.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="proposal-title">Tiêu đề *</Label>
              <Input id="proposal-title" value={form.title} maxLength={200}
                onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proposal-content">Nội dung chi tiết *</Label>
              <textarea
                id="proposal-content"
                className="w-full min-h-36 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                value={form.content}
                maxLength={5000}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
              />
              <p className="text-xs text-[hsl(var(--muted-foreground))] text-right">{form.content.length}/5000</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Hủy</Button>
            <Button onClick={handleUpdate} disabled={updateMut.isPending}>
              {updateMut.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Thu hồi kiến nghị */}
      <Dialog open={!!withdrawTarget} onOpenChange={(v) => { if (!v) setWithdrawTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Thu hồi kiến nghị?</DialogTitle>
            <DialogDescription>
              Kiến nghị <strong className="text-[hsl(var(--foreground))]">{withdrawTarget?.title}</strong> sẽ
              được đánh dấu đã thu hồi và HR không xử lý nữa. Bạn có thể gửi kiến nghị mới bất cứ lúc nào.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawTarget(null)}>Hủy</Button>
            <Button disabled={withdrawMut.isPending}
              onClick={() => withdrawTarget && withdrawMut.mutate(withdrawTarget.id)}>
              {withdrawMut.isPending ? 'Đang thu hồi...' : 'Thu hồi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default MyProposalsPage
