import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Plus, Clock, CheckCircle, XCircle, Undo2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  feedbackApi, FeedbackTypeLabel, FeedbackStatusLabel,
  canWithdrawFeedback, canDeleteFeedback,
  type Feedback, type FeedbackStatus,
} from '@/api/feedback'
import { getApiErrorMessage } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

const statusVariant: Record<FeedbackStatus, 'default' | 'warning' | 'success' | 'destructive' | 'outline'> = {
  PENDING: 'warning',
  REVIEWING: 'default',
  RESOLVED: 'success',
  REJECTED: 'destructive',
  WITHDRAWN: 'outline',
}

const StatusIcon = ({ status }: { status: FeedbackStatus }) => {
  if (status === 'RESOLVED') return <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
  if (status === 'REJECTED') return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
  if (status === 'WITHDRAWN') return <Undo2 className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
  return <Clock className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
}

/** Hành động nhân viên đang xác nhận trên phản hồi của mình */
type PendingAction = { kind: 'withdraw' | 'delete'; feedback: Feedback }

interface MyFeedbackListProps {
  /** Chuyển sang tab gửi phản hồi mới */
  onCreateNew: () => void
}

const MyFeedbackList: React.FC<MyFeedbackListProps> = ({ onCreateNew }) => {
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['my-feedbacks', page],
    queryFn: () => feedbackApi.getMy({ page, limit: 10 }),
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['my-feedbacks'] })
    // Số phản hồi trên dashboard cá nhân cũng đổi theo
    queryClient.invalidateQueries({ queryKey: ['employee-dashboard'] })
  }

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => feedbackApi.withdraw(id),
    onSuccess: () => {
      invalidate()
      toast.success('Đã thu hồi phản hồi')
      setPendingAction(null)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Thu hồi thất bại')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => feedbackApi.remove(id),
    onSuccess: () => {
      invalidate()
      toast.success('Đã xóa phản hồi')
      setPendingAction(null)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Xóa thất bại')),
  })

  const isActing = withdrawMutation.isPending || deleteMutation.isPending

  const confirmAction = () => {
    if (!pendingAction) return
    if (pendingAction.kind === 'withdraw') withdrawMutation.mutate(pendingAction.feedback.id)
    else deleteMutation.mutate(pendingAction.feedback.id)
  }

  const result = (data?.data as any)?.data ?? data?.data
  const feedbacks: Feedback[] = result?.items ?? []
  const total: number = result?.total ?? 0

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="text-center py-12 text-[hsl(var(--muted-foreground))]">Đang tải...</div>
      ) : feedbacks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-[hsl(var(--muted-foreground))]">
            <MessageSquare className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Chưa có phản hồi nào</p>
            <p className="text-sm mt-1">Hãy gửi phản hồi đầu tiên của bạn</p>
            <Button className="mt-4 gap-2" size="sm" onClick={onCreateNew}>
              <Plus className="h-4 w-4" /> Gửi phản hồi
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {feedbacks.map((f) => (
            <Card key={f.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline" className="text-xs">{FeedbackTypeLabel[f.type]}</Badge>
                      {f.isAnonymous && <Badge variant="outline" className="text-xs text-[hsl(var(--muted-foreground))]">Ẩn danh</Badge>}
                    </div>
                    <p className="font-medium text-[hsl(var(--foreground))] truncate">{f.title}</p>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-2">{f.content}</p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-2">
                      {new Date(f.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <StatusIcon status={f.status} />
                      <Badge variant={statusVariant[f.status]}>{FeedbackStatusLabel[f.status]}</Badge>
                    </div>
                    {f.hrNote && (
                      <p className="text-xs text-[hsl(var(--muted-foreground))] max-w-40 text-right">
                        HR: {f.hrNote}
                      </p>
                    )}
                  </div>
                </div>

                {(canWithdrawFeedback(f.status) || canDeleteFeedback(f.status)) && (
                  <div className="mt-3 flex justify-end gap-2 border-t border-[hsl(var(--border))] pt-3">
                    {canWithdrawFeedback(f.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setPendingAction({ kind: 'withdraw', feedback: f })}
                      >
                        <Undo2 className="h-3.5 w-3.5" /> Thu hồi
                      </Button>
                    )}
                    {canDeleteFeedback(f.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                        onClick={() => setPendingAction({ kind: 'delete', feedback: f })}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {total > 10 && (
            <div className="flex justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
              <span className="flex items-center text-sm px-3">{page} / {Math.ceil(total / 10)}</span>
              <Button variant="outline" size="sm" disabled={page >= Math.ceil(total / 10)} onClick={() => setPage(p => p + 1)}>Sau</Button>
            </div>
          )}
        </div>
      )}

      {/* Xác nhận thu hồi / xóa */}
      <Dialog open={!!pendingAction} onOpenChange={(o) => { if (!o && !isActing) setPendingAction(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.kind === 'withdraw' ? 'Thu hồi phản hồi?' : 'Xóa phản hồi?'}
            </DialogTitle>
            <DialogDescription>
              {pendingAction?.kind === 'withdraw'
                ? 'Phản hồi sẽ được gỡ khỏi danh sách xử lý của HR. Bạn vẫn xem lại được ở tab này và có thể xóa hẳn sau đó.'
                : 'Phản hồi và toàn bộ file đính kèm sẽ bị xóa vĩnh viễn, không thể khôi phục.'}
            </DialogDescription>
          </DialogHeader>

          {pendingAction && (
            <p className="rounded-lg bg-[hsl(var(--secondary))] px-3 py-2 text-sm font-medium">
              {pendingAction.feedback.title}
            </p>
          )}

          <DialogFooter>
            <Button variant="outline" disabled={isActing} onClick={() => setPendingAction(null)}>Hủy</Button>
            <Button
              variant={pendingAction?.kind === 'delete' ? 'destructive' : 'default'}
              loading={isActing}
              onClick={confirmAction}
            >
              {pendingAction?.kind === 'withdraw' ? 'Thu hồi' : 'Xóa vĩnh viễn'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default MyFeedbackList
