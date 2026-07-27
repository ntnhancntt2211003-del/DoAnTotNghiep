import React, { useState, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Paperclip, X, Eye, EyeOff, Send, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { feedbackApi, FeedbackType, FeedbackTypeLabel } from '@/api/feedback'
import { cn, getApiErrorMessage } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const FEEDBACK_TYPES: FeedbackType[] = ['SALARY', 'OVERTIME', 'ENVIRONMENT', 'EQUIPMENT', 'MANAGEMENT', 'COLLEAGUE', 'BENEFIT', 'TRAINING', 'OTHER']

const MAX_FILES = 5
const MAX_FILE_SIZE = 10 * 1024 * 1024
const MIN_CONTENT_LENGTH = 10

const EMPTY_FORM = {
  type: '' as FeedbackType | '',
  title: '',
  content: '',
  isAnonymous: false,
}

type FieldName = 'type' | 'title' | 'content'
type FormErrors = Partial<Record<FieldName, string>>

const formatFileSize = (bytes: number): string =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Dấu * cho trường bắt buộc, ẩn khỏi screen reader vì đã có aria-required trên input */
const RequiredMark = () => <span aria-hidden="true" className="text-[hsl(var(--destructive))]"> *</span>

interface FieldErrorProps {
  id: string
  message?: string
}

const FieldError: React.FC<FieldErrorProps> = ({ id, message }) =>
  message ? (
    <p id={id} role="alert" className="text-xs text-[hsl(var(--destructive))]">{message}</p>
  ) : null

interface SubmitFeedbackFormProps {
  /** Gửi xong thì quay lại tab danh sách */
  onSubmitted: () => void
  /** Bấm Hủy */
  onCancel: () => void
}

const SubmitFeedbackForm: React.FC<SubmitFeedbackFormProps> = ({ onSubmitted, onCancel }) => {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLTextAreaElement>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [files, setFiles] = useState<File[]>([])
  const [errors, setErrors] = useState<FormErrors>({})

  const setField = <K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    // Xóa lỗi ngay khi người dùng bắt đầu sửa, không bắt chờ submit lại
    setErrors((prev) => (key in prev ? { ...prev, [key]: undefined } : prev))
  }

  const mutation = useMutation({
    mutationFn: () => feedbackApi.submit({ ...form, type: form.type as FeedbackType, attachments: files }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-feedbacks'] })
      queryClient.invalidateQueries({ queryKey: ['employee-dashboard'] })
      toast.success('Gửi phản hồi thành công!')
      setForm(EMPTY_FORM)
      setFiles([])
      setErrors({})
      onSubmitted()
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Gửi thất bại')),
  })

  const isSubmitting = mutation.isPending

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || [])
    const valid = selected.filter((f) => f.size <= MAX_FILE_SIZE)
    if (valid.length < selected.length) toast.warning('Một số file vượt quá 10MB và bị loại bỏ')
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES))
    e.target.value = ''
  }

  const removeFile = (i: number) => setFiles((prev) => prev.filter((_, idx) => idx !== i))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: FormErrors = {}
    if (!form.type) nextErrors.type = 'Vui lòng chọn loại phản hồi'
    if (!form.title.trim()) nextErrors.title = 'Vui lòng nhập tiêu đề'
    if (form.content.trim().length < MIN_CONTENT_LENGTH) {
      nextErrors.content = `Nội dung phải có ít nhất ${MIN_CONTENT_LENGTH} ký tự`
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      // Đưa con trỏ tới trường lỗi đầu tiên thay vì bắt người dùng tự tìm
      if (nextErrors.title) titleRef.current?.focus()
      else if (nextErrors.content) contentRef.current?.focus()
      return
    }

    mutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl space-y-6">
      <Card>
        <CardContent className="space-y-6 pt-6">
          {/* Loại phản hồi */}
          <fieldset className="space-y-2" disabled={isSubmitting}>
            <legend className="text-sm font-medium leading-none">
              Loại phản hồi<RequiredMark />
            </legend>
            <div className="flex flex-wrap gap-2 pt-1">
              {FEEDBACK_TYPES.map((t) => {
                const active = form.type === t
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setField('type', t)}
                    className={cn(
                      'inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--background))]',
                      'disabled:cursor-not-allowed disabled:opacity-60',
                      active
                        ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))] text-white'
                        : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--foreground))]'
                    )}
                  >
                    {FeedbackTypeLabel[t]}
                  </button>
                )
              })}
            </div>
            <FieldError id="feedback-type-error" message={errors.type} />
          </fieldset>

          {/* Tiêu đề */}
          <div className="space-y-1.5">
            <Label htmlFor="feedback-title">Tiêu đề<RequiredMark /></Label>
            <Input
              id="feedback-title"
              ref={titleRef}
              placeholder="Tóm tắt nội dung phản hồi"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              maxLength={200}
              disabled={isSubmitting}
              aria-required="true"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'feedback-title-error' : undefined}
              className={cn(errors.title && 'border-[hsl(var(--destructive))]')}
            />
            <div className="flex items-start justify-between gap-3">
              <FieldError id="feedback-title-error" message={errors.title} />
              <p className="ml-auto text-xs text-[hsl(var(--muted-foreground))]">{form.title.length}/200</p>
            </div>
          </div>

          {/* Nội dung */}
          <div className="space-y-1.5">
            <Label htmlFor="feedback-content">Nội dung<RequiredMark /></Label>
            <textarea
              id="feedback-content"
              ref={contentRef}
              className={cn(
                // Khớp token với <Input> để textarea và input không lệch nền/viền
                'w-full min-h-40 resize-y rounded-md border bg-[hsl(var(--secondary))] px-3 py-2 text-sm leading-relaxed text-[hsl(var(--foreground))]',
                'placeholder:text-[hsl(var(--muted-foreground))] transition-all duration-200',
                'focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] focus:border-[hsl(var(--primary))]',
                'disabled:cursor-not-allowed disabled:opacity-50',
                errors.content ? 'border-[hsl(var(--destructive))]' : 'border-[hsl(var(--input))]'
              )}
              placeholder="Mô tả chi tiết phản hồi của bạn: sự việc xảy ra khi nào, ở đâu, bạn mong muốn được xử lý ra sao..."
              value={form.content}
              onChange={(e) => setField('content', e.target.value)}
              maxLength={5000}
              disabled={isSubmitting}
              aria-required="true"
              aria-invalid={!!errors.content}
              aria-describedby={errors.content ? 'feedback-content-error' : 'feedback-content-hint'}
            />
            <div className="flex items-start justify-between gap-3">
              {errors.content ? (
                <FieldError id="feedback-content-error" message={errors.content} />
              ) : (
                <p id="feedback-content-hint" className="text-xs text-[hsl(var(--muted-foreground))]">
                  Tối thiểu {MIN_CONTENT_LENGTH} ký tự
                </p>
              )}
              <p className="ml-auto shrink-0 text-xs text-[hsl(var(--muted-foreground))]">{form.content.length}/5000</p>
            </div>
          </div>

          {/* File đính kèm */}
          <div className="space-y-2">
            <Label htmlFor="feedback-attachments">Đính kèm minh chứng</Label>
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              Ảnh, PDF hoặc Word — tối đa {MAX_FILES} file, mỗi file dưới 10MB
            </p>

            {files.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${i}`}
                    className="flex items-center gap-2 rounded-md bg-[hsl(var(--secondary))] py-1.5 pl-3 pr-1.5"
                  >
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--muted-foreground))]" />
                    <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                    <span className="shrink-0 text-xs text-[hsl(var(--muted-foreground))]">{formatFileSize(f.size)}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      disabled={isSubmitting}
                      aria-label={`Xóa file ${f.name}`}
                      className={cn(
                        'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-[hsl(var(--muted-foreground))] transition-colors',
                        'hover:bg-[hsl(var(--destructive)/0.1)] hover:text-[hsl(var(--destructive))]',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
                        'disabled:cursor-not-allowed disabled:opacity-60'
                      )}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {files.length < MAX_FILES && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={isSubmitting}
                className={cn(
                  'flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[hsl(var(--border))] px-3 text-sm text-[hsl(var(--muted-foreground))] transition-colors',
                  'hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
                  'disabled:cursor-not-allowed disabled:opacity-60'
                )}
              >
                <Plus className="h-4 w-4" /> Thêm file ({files.length}/{MAX_FILES})
              </button>
            )}
            <input
              id="feedback-attachments"
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx"
              onChange={handleFileChange}
              className="sr-only"
              tabIndex={-1}
            />
          </div>

          {/* Ẩn danh — bấm được cả khối, không chỉ mỗi ô vuông */}
          <button
            type="button"
            role="switch"
            aria-checked={form.isAnonymous}
            aria-labelledby="anonymous-label"
            aria-describedby="anonymous-hint"
            onClick={() => setField('isAnonymous', !form.isAnonymous)}
            disabled={isSubmitting}
            className={cn(
              'flex w-full cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--background))]',
              'disabled:cursor-not-allowed disabled:opacity-60',
              form.isAnonymous
                ? 'border-[hsl(var(--primary)/0.4)] bg-[hsl(var(--primary)/0.06)]'
                : 'border-[hsl(var(--border))] bg-[hsl(var(--secondary))] hover:border-[hsl(var(--primary)/0.4)]'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors',
                form.isAnonymous
                  ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))] text-white'
                  : 'border-[hsl(var(--border))] bg-[hsl(var(--background))]'
              )}
            >
              {form.isAnonymous && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="space-y-1">
              <span id="anonymous-label" className="flex items-center gap-2 text-sm font-medium">
                {form.isAnonymous
                  ? <EyeOff className="h-4 w-4 text-[hsl(var(--primary))]" />
                  : <Eye className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />}
                Gửi ẩn danh
              </span>
              <span id="anonymous-hint" className="block text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
                Khi bật, HR sẽ không biết bạn là ai. Hệ thống vẫn xác minh bạn là nhân viên thật để tránh spam.
              </span>
            </span>
          </button>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={isSubmitting} className="gap-2">
          <Send className="h-4 w-4" /> Gửi phản hồi
        </Button>
      </div>
    </form>
  )
}

export default SubmitFeedbackForm
