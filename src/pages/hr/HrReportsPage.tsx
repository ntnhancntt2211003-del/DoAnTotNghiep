import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { TrendingUp, AlertCircle } from 'lucide-react'
import { dashboardApi } from '@/api/dashboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const HrReportsPage: React.FC = () => {
  const { data: overviewData } = useQuery({ queryKey: ['dashboard-overview'], queryFn: dashboardApi.getOverview })
  const { data: trendData } = useQuery({ queryKey: ['feedback-trend'], queryFn: dashboardApi.getFeedbackTrend })
  const { data: typeData } = useQuery({ queryKey: ['feedback-by-type'], queryFn: dashboardApi.getFeedbackByType })

  const overview = (overviewData?.data as any)?.data ?? overviewData?.data
  const trend = (trendData?.data as any)?.data ?? trendData?.data ?? []
  const byType = (typeData?.data as any)?.data ?? typeData?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Báo cáo & Phân tích</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">Tổng hợp dữ liệu phản hồi người lao động</p>
      </div>

      {/* Overview stats */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Tổng nhân viên', value: overview.stats?.totalEmployees, icon: '👥' },
            { label: 'Tổng phản hồi', value: overview.stats?.totalFeedbacks, icon: '💬' },
            { label: 'Kiến nghị', value: overview.stats?.totalProposals, icon: '⭐' },
            { label: 'Khiếu nại', value: overview.stats?.totalComplaints, icon: '⚠️' },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="pt-4 pb-4">
                <p className="text-2xl mb-1">{s.icon}</p>
                <p className="text-2xl font-bold">{s.value ?? 0}</p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Feedback Trend */}
      {trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Xu hướng phản hồi 6 tháng gần nhất
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {trend.map((t: any) => {
                const max = Math.max(...trend.map((x: any) => x.total), 1)
                return (
                  <div key={t.label} className="flex items-center gap-3">
                    <span className="text-xs w-16 shrink-0 text-[hsl(var(--muted-foreground))]">{t.label}</span>
                    <div className="flex-1 h-6 rounded bg-[hsl(var(--secondary))] overflow-hidden flex">
                      <div className="h-full bg-green-500/60" style={{ width: `${(t.positive / max) * 100}%` }} title={`Tích cực: ${t.positive}`} />
                      <div className="h-full bg-gray-400/60" style={{ width: `${(t.neutral / max) * 100}%` }} title={`Trung lập: ${t.neutral}`} />
                      <div className="h-full bg-red-500/60" style={{ width: `${(t.negative / max) * 100}%` }} title={`Tiêu cực: ${t.negative}`} />
                    </div>
                    <span className="text-xs w-8 text-right text-[hsl(var(--muted-foreground))]">{t.total}</span>
                  </div>
                )
              })}
              <div className="flex gap-4 text-xs text-[hsl(var(--muted-foreground))] pt-1">
                <span className="flex items-center gap-1"><span className="h-2 w-4 rounded bg-green-500/60 inline-block" /> Tích cực</span>
                <span className="flex items-center gap-1"><span className="h-2 w-4 rounded bg-gray-400/60 inline-block" /> Trung lập</span>
                <span className="flex items-center gap-1"><span className="h-2 w-4 rounded bg-red-500/60 inline-block" /> Tiêu cực</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* By Type */}
      {byType.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-4 w-4 text-orange-600 dark:text-orange-400" /> Phân bổ theo loại phản hồi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {byType.map((t: any) => {
                const total = byType.reduce((s: number, x: any) => s + x._count.id, 0) || 1
                const pct = Math.round((t._count.id / total) * 100)
                return (
                  <div key={t.type} className="flex items-center gap-3">
                    <span className="text-xs w-28 shrink-0 text-[hsl(var(--muted-foreground))]">{t.type}</span>
                    <div className="flex-1 h-4 rounded-full bg-[hsl(var(--secondary))] overflow-hidden">
                      <div className="h-full bg-[hsl(var(--primary))] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs w-12 text-right text-[hsl(var(--muted-foreground))]">{t._count.id} ({pct}%)</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default HrReportsPage
