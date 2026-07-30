import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { AlertTriangle, Plus, Undo2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  complaintApi, ComplaintTypeLabel, ComplaintStatusLabel,
  canWithdrawComplaint, canDeleteComplaint,
  type Complaint, type ComplaintStatus,
} from '@/api/complaint'
import { getApiErrorMessage } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

const statusVariant: Record<ComplaintStatus, 'default' | 'warning' | 'success' | 'destructive' | 'outline'> = {
  PENDING: 'warning', IN_PROGRESS: 'default', RESOLVED: 'success', REJECTED: 'destructive', WITHDRAWN: 'outline',
}

/** Hành động người gửi đang xác nhận trên khiếu nại của mình */
type PendingAction = { kind: 'withdraw' | 'delete'; complaint: Complaint }

const MyComplaintsPage: React.FC = () => {
  const qc = useQueryClient()
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)

  const { data, isLoading } = useQuery({ queryKey: ['my-complaints'], queryFn: complaintApi.getMy })
  const complaints: Complaint[] = (data?.data as any)?.data ?? data?.data ?? []

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['my-complaints'] })
    // Số khiếu nại trên dashboard cá nhân cũng đổi theo
    qc.invalidateQueries({ queryKey: ['employee-dashboard'] })
  }

  const withdrawMut = useMutation({
    mutationFn: (id: string) => complaintApi.withdraw(id),
    onSuccess: () => { invalidate(); setPendingAction(null); toast.success('Đã thu hồi khiếu nại') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Thu hồi thất bại')),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => complaintApi.remove(id),
    onSuccess: () => { invalidate(); setPendingAction(null); toast.success('Đã xóa khiếu nại') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Xóa thất bại')),
  })

  const isActing = withdrawMut.isPending || deleteMut.isPending

  const confirmAction = () => {
    if (!pendingAction) return
    if (pendingAction.kind === 'withdraw') withdrawMut.mutate(pendingAction.complaint.id)
    else deleteMut.mutate(pendingAction.complaint.id)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Khiếu nại của tôi</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">Theo dõi tiến độ xử lý khiếu nại</p>
        </div>
        <Button asChild className="gap-2"><Link to="/complaints/submit"><Plus className="h-4 w-4" /> Gửi khiếu nại</Link></Button>
      </div>

      {isLoading ? <div className="text-center py-12 text-[hsl(var(--muted-foreground))]">Đang tải...</div>
        : complaints.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12 text-[hsl(var(--muted-foreground))]">
            <AlertTriangle className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Chưa có khiếu nại nào</p>
          </CardContent></Card>
        ) : (
          <div className="space-y-3">
            {complaints.map((c) => (
              <Card key={c.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs">{ComplaintTypeLabel[c.type]}</Badge>
                      </div>
                      <p className="font-medium truncate">{c.title}</p>
                      <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-2">{c.content}</p>
                      <p className="text-xs text-[hsl(var(--muted-foreground))] mt-2">{new Date(c.createdAt).toLocaleDateString('vi-VN')}</p>
                      {c.hrNote && <p className="text-xs mt-2 p-2 rounded bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]">HR: {c.hrNote}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant={statusVariant[c.status]}>{ComplaintStatusLabel[c.status]}</Badge>
                      {(canWithdrawComplaint(c.status) || canDeleteComplaint(c.status)) && (
                        <div className="flex gap-1">
                          {canWithdrawComplaint(c.status) && (
                            <Button size="sm" variant="outline" className="gap-1" disabled={isActing}
                              onClick={() => setPendingAction({ kind: 'withdraw', complaint: c })}>
                              <Undo2 className="h-3.5 w-3.5" /> Thu hồi
                            </Button>
                          )}
                          {canDeleteComplaint(c.status) && (
                            <Button size="sm" variant="outline" className="gap-1 text-[hsl(var(--destructive))]" disabled={isActing}
                              onClick={() => setPendingAction({ kind: 'delete', complaint: c })}>
                              <Trash2 className="h-3.5 w-3.5" /> Xóa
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

      <Dialog open={!!pendingAction} onOpenChange={(v) => { if (!v) setPendingAction(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.kind === 'withdraw' ? 'Thu hồi khiếu nại?' : 'Xóa khiếu nại?'}
            </DialogTitle>
            <DialogDescription>
              {pendingAction?.kind === 'withdraw' ? (
                <>
                  Khiếu nại <strong className="text-[hsl(var(--foreground))]">{pendingAction.complaint.title}</strong> sẽ
                  được đánh dấu đã thu hồi và HR không xử lý nữa. Bạn vẫn xem lại được hoặc xóa hẳn sau đó.
                </>
              ) : (
                <>
                  Khiếu nại <strong className="text-[hsl(var(--foreground))]">{pendingAction?.complaint.title}</strong> sẽ
                  bị xóa khỏi hệ thống. Hành động này không thể hoàn tác.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingAction(null)}>Hủy</Button>
            <Button
              variant={pendingAction?.kind === 'delete' ? 'destructive' : 'default'}
              disabled={isActing}
              onClick={confirmAction}
            >
              {isActing
                ? 'Đang xử lý...'
                : pendingAction?.kind === 'withdraw' ? 'Thu hồi' : 'Xóa khiếu nại'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default MyComplaintsPage
