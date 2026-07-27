import * as React from 'react'
import { cn } from '@/lib/utils'

const Badge = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default' | 'success' | 'warning' | 'destructive' | 'outline' }>(
  ({ className, variant = 'default', ...props }, ref) => {
    // Light mode cần tông đậm (-700/-800) mới đạt tương phản 4.5:1 trên nền sáng;
    // dark mode giữ tông -400 cho dễ đọc trên nền tối.
    const variants = {
      default: 'bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.3)]',
      success: 'bg-green-500/15 text-green-700 dark:text-green-400 border border-green-600/30',
      warning: 'bg-yellow-500/20 text-yellow-800 dark:text-yellow-400 border border-yellow-600/30',
      destructive: 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-600/30',
      outline: 'border border-[hsl(var(--border))] text-[hsl(var(--foreground))]',
    }
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
          variants[variant],
          className
        )}
        {...props}
      />
    )
  }
)
Badge.displayName = 'Badge'

export { Badge }
