import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { GraduationCap, HardHat, UserCheck, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { authApi, type WorkerType } from '@/api/auth'
import { positionsApi } from '@/api/positions'
import { departmentsApi } from '@/api/departments'
import { getApiErrorMessage } from '@/lib/utils'

const schema = z.object({
  // Bắt buộc chọn — không có giá trị mặc định để người dùng không vô tình bỏ qua
  workerType: z.enum(['intern', 'employee'], {
    message: 'Vui lòng chọn bạn là sinh viên thực tập hay người lao động',
  }),
  fullName: z.string().trim().min(2, 'Họ tên ít nhất 2 ký tự').max(100, 'Họ tên tối đa 100 ký tự'),
  phone: z.string().trim().max(15, 'Số điện thoại tối đa 15 ký tự').optional(),
  departmentId: z.string().optional(),
  positionId: z.string().optional(),
})
type FormData = z.infer<typeof schema>

interface WorkerTypeOption {
  value: WorkerType
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
}

const WORKER_TYPE_OPTIONS: WorkerTypeOption[] = [
  { value: 'intern', label: 'Sinh viên thực tập', hint: 'Đang thực tập tại công ty', icon: GraduationCap },
  { value: 'employee', label: 'Người lao động', hint: 'Nhân viên chính thức', icon: HardHat },
]

const CompleteProfilePage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? ''
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const selectedType = watch('workerType')

  const { data: draft, isLoading, isError, error } = useQuery({
    queryKey: ['profile-draft', token],
    queryFn: () => authApi.getProfileDraft(token),
    enabled: Boolean(token),
    retry: false,
  })

  const { data: posData } = useQuery({ queryKey: ['positions-public'], queryFn: positionsApi.getAll })
  const positions = (posData?.data as any)?.data ?? posData?.data ?? []

  const { data: depData } = useQuery({ queryKey: ['departments-public'], queryFn: departmentsApi.getAll })
  const departments = (depData?.data as any)?.data ?? depData?.data ?? []

  // Điền trước họ tên/SĐT lấy từ tài khoản Google
  useEffect(() => {
    if (!draft) return
    reset({
      fullName: draft.fullName ?? '',
      phone: draft.phone ?? '',
      departmentId: draft.departmentId ?? '',
      positionId: draft.positionId ?? '',
    })
  }, [draft, reset])

  useEffect(() => {
    if (!token) {
      toast.error('Thiếu token hoàn thiện hồ sơ. Vui lòng đăng nhập Google lại.')
      navigate('/login', { replace: true })
    }
  }, [token, navigate])

  const onSubmit = async (data: FormData) => {
    setSubmitting(true)
    try {
      const result = await authApi.completeProfile({
        token,
        workerType: data.workerType,
        fullName: data.fullName,
        phone: data.phone || undefined,
        departmentId: data.departmentId || undefined,
        positionId: data.positionId || undefined,
      })
      toast.success(result.message)
      navigate('/register/pending', { replace: true })
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Lưu hồ sơ thất bại'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!token) return null

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[hsl(var(--primary))] border-t-transparent" />
          <p className="text-sm text-[hsl(var(--muted-foreground))]">Đang tải hồ sơ...</p>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))] px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 space-y-4">
            <h2 className="text-xl font-bold">Không mở được hồ sơ</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              {getApiErrorMessage(error, 'Link hoàn thiện hồ sơ không hợp lệ hoặc đã hết hạn.')}
            </p>
            <Link to="/login">
              <Button variant="outline" className="w-full mt-2">Quay lại đăng nhập</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))] px-4 py-10">
      <div className="w-full max-w-lg animate-slide-up">
        <div className="mb-6 text-center">
          <div className="h-12 w-12 gradient-primary rounded-xl flex items-center justify-center shadow-sm mx-auto mb-4">
            <UserCheck className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">Hoàn thiện hồ sơ</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
            Cần thêm vài thông tin trước khi admin duyệt tài khoản
          </p>
          {draft?.email && (
            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-2">
              Đăng nhập bằng <span className="font-medium text-[hsl(var(--foreground))]">{draft.email}</span>
            </p>
          )}
        </div>

        <Card>
          <CardContent className="pt-6 pb-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              {/* Loại tài khoản — bắt buộc chọn */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">
                  Bạn là <span className="text-[hsl(var(--destructive))]">*</span>
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WORKER_TYPE_OPTIONS.map((opt) => {
                    const Icon = opt.icon
                    const active = selectedType === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setValue('workerType', opt.value, { shouldValidate: true })}
                        aria-pressed={active}
                        className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.06)] ring-2 ring-[hsl(var(--primary)/0.25)]'
                            : 'border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.5)]'
                        }`}
                      >
                        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${active ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`} />
                        <span>
                          <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">{opt.label}</span>
                          <span className="block text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{opt.hint}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
                {errors.workerType && (
                  <p className="text-xs text-[hsl(var(--destructive))]">{errors.workerType.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-sm font-semibold">
                  Họ và tên <span className="text-[hsl(var(--destructive))]">*</span>
                </Label>
                <Input id="fullName" placeholder="Nguyễn Văn A" {...register('fullName')} />
                {errors.fullName && (
                  <p className="text-xs text-[hsl(var(--destructive))]">{errors.fullName.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-sm font-semibold">Số điện thoại</Label>
                  <Input id="phone" placeholder="0901234567" {...register('phone')} />
                  {errors.phone && (
                    <p className="text-xs text-[hsl(var(--destructive))]">{errors.phone.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="departmentId" className="text-sm font-semibold">Phòng ban</Label>
                  <select
                    id="departmentId"
                    className="w-full h-9 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.3)] focus:border-[hsl(var(--primary))] transition-all"
                    {...register('departmentId')}
                  >
                    <option value="">-- Chọn phòng ban --</option>
                    {departments.map((d: any) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="positionId" className="text-sm font-semibold">Chức vụ</Label>
                <select
                  id="positionId"
                  className="w-full h-9 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.3)] focus:border-[hsl(var(--primary))] transition-all"
                  {...register('positionId')}
                >
                  <option value="">-- Chọn chức vụ --</option>
                  {positions.map((p: any) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <Button type="submit" className="w-full gap-2" size="lg" disabled={submitting}>
                {submitting ? 'Đang lưu...' : (
                  <><span>Gửi hồ sơ chờ duyệt</span><ArrowRight className="h-4 w-4" /></>
                )}
              </Button>

              <p className="text-xs text-center text-[hsl(var(--muted-foreground))]">
                Mã nhân viên sẽ được cấp tự động theo loại tài khoản bạn chọn.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default CompleteProfilePage
