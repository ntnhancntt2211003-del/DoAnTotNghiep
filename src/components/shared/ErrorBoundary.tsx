import React from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryProps {
  children: React.ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/**
 * Chặn lỗi render của React để không trắng cả màn hình.
 * Phải là class component — React chưa có hook tương đương getDerivedStateFromError.
 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  private handleReload = () => {
    this.setState({ error: null })
    window.location.reload()
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--background))] p-6">
        <div className="w-full max-w-md space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/50">
            <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-[hsl(var(--foreground))]">Đã xảy ra lỗi</h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Giao diện gặp sự cố ngoài dự kiến. Bạn thử tải lại trang, nếu vẫn lỗi hãy báo cho quản trị viên.
            </p>
          </div>

          {import.meta.env.DEV && (
            <pre className="max-h-40 overflow-auto rounded-lg bg-[hsl(var(--secondary))] p-3 text-left text-xs text-[hsl(var(--muted-foreground))]">
              {error.message}
            </pre>
          )}

          <Button onClick={this.handleReload} className="gap-2">
            <RotateCcw className="h-4 w-4" /> Tải lại trang
          </Button>
        </div>
      </div>
    )
  }
}

export default ErrorBoundary
