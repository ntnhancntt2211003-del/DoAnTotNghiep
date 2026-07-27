import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { BarChart3, ChevronRight, Star } from 'lucide-react'
import { toast } from 'sonner'
import { evaluationApi, type CreateEvaluationDto, type WorkplaceEvaluation } from '@/api/evaluation'
import { formatDate, getApiErrorMessage } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

const now = new Date()

/** Các key điểm số trong một lượt đánh giá */
type ScoreKey = Extract<keyof CreateEvaluationDto, `${string}Score`>

interface ScoreField {
  key: ScoreKey
  label: string
}

const SCORE_FIELDS: ScoreField[] = [
  { key: 'salaryScore', label: 'Lương thưởng' },
  { key: 'managementScore', label: 'Quản lý' },
  { key: 'colleagueScore', label: 'Đồng nghiệp' },
  { key: 'environmentScore', label: 'Môi trường làm việc' },
  { key: 'benefitScore', label: 'Phúc lợi' },
  { key: 'trainingScore', label: 'Đào tạo' },
]

/** Nhãn mô tả theo thang điểm trung bình */
const scoreLabel = (score: number): string => {
  if (score >= 4.5) return 'Rất hài lòng'
  if (score >= 3.5) return 'Hài lòng'
  if (score >= 2.5) return 'Bình thường'
  if (score >= 1.5) return 'Chưa hài lòng'
  return 'Không hài lòng'
}

const StarRating: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} onClick={() => onChange(n)} className="p-0.5">
        <Star className={`h-6 w-6 transition-colors ${n <= value ? 'fill-yellow-400 text-yellow-600 dark:text-yellow-400' : 'text-[hsl(var(--border))] hover:text-yellow-300'}`} />
      </button>
    ))}
    {value > 0 && <span className="flex items-center text-sm ml-2 text-[hsl(var(--muted-foreground))]">{value}/5</span>}
  </div>
)

interface StarDisplayProps {
  value: number
  size?: 'sm' | 'md'
}

/** Hiển thị sao ở chế độ chỉ đọc (dùng trong phần xem chi tiết) */
const StarDisplay: React.FC<StarDisplayProps> = ({ value, size = 'sm' }) => {
  const cls = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${cls} ${n <= Math.round(value) ? 'fill-yellow-400 text-yellow-600 dark:text-yellow-400' : 'text-[hsl(var(--border))]'}`} />
      ))}
    </div>
  )
}

interface EvaluationDetailDialogProps {
  evaluation: WorkplaceEvaluation | null
  onClose: () => void
}

/** Dialog xem chi tiết điểm từng tiêu chí của một tháng đã đánh giá */
const EvaluationDetailDialog: React.FC<EvaluationDetailDialogProps> = ({ evaluation, onClose }) => {
  if (!evaluation) return null

  const scores = SCORE_FIELDS.map((f) => ({ ...f, value: evaluation[f.key] }))
  const maxScore = Math.max(...scores.map((s) => s.value))
  const minScore = Math.min(...scores.map((s) => s.value))
  const highest = scores.filter((s) => s.value === maxScore)
  const lowest = scores.filter((s) => s.value === minScore)

  return (
    <Dialog open={!!evaluation} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chi tiết đánh giá tháng {evaluation.month}/{evaluation.year}</DialogTitle>
          <DialogDescription>Đã gửi ngày {formatDate(evaluation.createdAt)}</DialogDescription>
        </DialogHeader>

        {/* Tổng quan */}
        <div className="flex items-center gap-4 rounded-lg bg-[hsl(var(--secondary))] p-4">
          <div className="text-center">
            <p className="text-3xl font-bold text-yellow-600 dark:text-yellow-400">{evaluation.averageScore.toFixed(1)}</p>
            <p className="text-xs text-[hsl(var(--muted-foreground))]">/ 5 điểm</p>
          </div>
          <div className="space-y-1">
            <StarDisplay value={evaluation.averageScore} size="md" />
            <p className="text-sm font-medium">{scoreLabel(evaluation.averageScore)}</p>
          </div>
        </div>

        {/* Điểm từng tiêu chí */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            Điểm từng tiêu chí
          </h3>
          {scores.map((s) => (
            <div key={s.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span>{s.label}</span>
                <div className="flex items-center gap-2">
                  <StarDisplay value={s.value} />
                  <span className="w-8 text-right font-medium">{s.value}/5</span>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[hsl(var(--secondary))]">
                <div className="h-full rounded-full bg-yellow-400" style={{ width: `${(s.value / 5) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>

        {/* Điểm nổi bật */}
        {maxScore !== minScore && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Hài lòng nhất</p>
              <p className="font-medium text-green-600 dark:text-green-400">{highest.map((s) => s.label).join(', ')}</p>
            </div>
            <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Cần cải thiện</p>
              <p className="font-medium text-orange-600 dark:text-orange-400">{lowest.map((s) => s.label).join(', ')}</p>
            </div>
          </div>
        )}

        {/* Nhận xét */}
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            Nhận xét thêm
          </h3>
          <p className="whitespace-pre-wrap text-sm text-[hsl(var(--muted-foreground))]">
            {evaluation.comment || 'Không có nhận xét.'}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const EvaluationPage: React.FC = () => {
  const qc = useQueryClient()
  const [scores, setScores] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  const [detailEvaluation, setDetailEvaluation] = useState<WorkplaceEvaluation | null>(null)

  const { data: myData } = useQuery({ queryKey: ['my-evaluations'], queryFn: evaluationApi.getMy })
  const myEvaluations: WorkplaceEvaluation[] = (myData?.data as any)?.data ?? myData?.data ?? []

  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  const currentEvaluation = myEvaluations.find((e) => e.month === currentMonth && e.year === currentYear)
  const alreadyEvaluated = !!currentEvaluation

  const mutation = useMutation({
    mutationFn: () => evaluationApi.submit({
      month: currentMonth,
      year: currentYear,
      salaryScore: scores.salaryScore ?? 0,
      managementScore: scores.managementScore ?? 0,
      colleagueScore: scores.colleagueScore ?? 0,
      environmentScore: scores.environmentScore ?? 0,
      benefitScore: scores.benefitScore ?? 0,
      trainingScore: scores.trainingScore ?? 0,
      comment: comment || undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-evaluations'] }); toast.success('Đánh giá tháng này thành công!') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Gửi thất bại')),
  })

  const handleSubmit = () => {
    const missing = SCORE_FIELDS.filter((f) => !scores[f.key])
    if (missing.length > 0) { toast.error(`Vui lòng đánh giá: ${missing.map(f => f.label).join(', ')}`); return }
    mutation.mutate()
  }

  const avgScore = SCORE_FIELDS.length > 0
    ? SCORE_FIELDS.reduce((s, f) => s + (scores[f.key] ?? 0), 0) / SCORE_FIELDS.length
    : 0

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đánh giá môi trường làm việc</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">Đánh giá tháng {currentMonth}/{currentYear}</p>
      </div>

      {alreadyEvaluated ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-[hsl(var(--muted-foreground))]">
            <BarChart3 className="h-10 w-10 mb-3 text-green-600 dark:text-green-400" />
            <p className="font-medium text-[hsl(var(--foreground))]">Bạn đã đánh giá tháng {currentMonth}/{currentYear}</p>
            <p className="text-sm mt-1">Cảm ơn đóng góp của bạn! Mỗi tháng chỉ đánh giá 1 lần.</p>
            <div className="mt-4 flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
              <StarDisplay value={currentEvaluation.averageScore} size="md" />
              <span className="font-bold">{currentEvaluation.averageScore.toFixed(1)}</span>
              <span className="text-xs text-[hsl(var(--muted-foreground))]">/5</span>
            </div>
            <Button variant="outline" className="mt-4" onClick={() => setDetailEvaluation(currentEvaluation)}>
              Xem chi tiết đánh giá
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Đánh giá theo tiêu chí</span>
              {avgScore > 0 && (
                <span className="text-sm font-normal text-[hsl(var(--muted-foreground))]">
                  Trung bình: <span className="text-yellow-600 dark:text-yellow-400 font-semibold">{avgScore.toFixed(1)}/5</span>
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {SCORE_FIELDS.map((f) => (
              <div key={f.key} className="space-y-2">
                <Label>{f.label} *</Label>
                <StarRating
                  value={scores[f.key] ?? 0}
                  onChange={(v) => setScores((prev) => ({ ...prev, [f.key]: v }))}
                />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label>Nhận xét thêm (tùy chọn)</Label>
              <textarea
                className="w-full min-h-24 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                placeholder="Ý kiến khác của bạn..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
              />
            </div>
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full">
              {mutation.isPending ? 'Đang gửi...' : 'Gửi đánh giá'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Lịch sử đánh giá */}
      {myEvaluations.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-sm text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Lịch sử đánh giá</h2>
          {myEvaluations.map((e) => (
            <Card
              key={e.id}
              role="button"
              tabIndex={0}
              onClick={() => setDetailEvaluation(e)}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setDetailEvaluation(e) } }}
              className="cursor-pointer transition-colors hover:border-[hsl(var(--primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
            >
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Tháng {e.month}/{e.year}</p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">{scoreLabel(e.averageScore)} · {formatDate(e.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-yellow-600 dark:text-yellow-400">
                      <Star className="h-4 w-4 fill-current" />
                      <span className="font-bold">{e.averageScore.toFixed(1)}</span>
                      <span className="text-[hsl(var(--muted-foreground))] text-xs">/5</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
                  </div>
                </div>
                {e.comment && <p className="text-sm text-[hsl(var(--muted-foreground))] mt-2 line-clamp-2">{e.comment}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <EvaluationDetailDialog evaluation={detailEvaluation} onClose={() => setDetailEvaluation(null)} />
    </div>
  )
}

export default EvaluationPage
