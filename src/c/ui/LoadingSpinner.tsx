import { cn } from '@/lib/utils'

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/** Pure CSS spinner. No hooks → safe in both server and client components. */
export function LoadingSpinner({ size = 'md', className }: LoadingSpinnerProps) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' }
  return (
    <div className={cn('relative', sizes[size], className)}>
      <div className="absolute inset-0 rounded-full border-2 border-white/10" />
      <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-400 animate-spin" />
    </div>
  )
}

/**
 * PageLoader — full-section loading state.
 *
 * v0.11.56: accepts an optional `label` prop. Callers in client components
 * should pass `t('common.loading')`; callers in server components should
 * pass the result of `getServerT()`'s `t`. The Hebrew default is preserved
 * for backward compatibility so the file can still be rendered as a server
 * component without dragging in the i18n provider.
 */
export function PageLoader({ label = 'טוען...' }: { label?: string } = {}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center space-y-4">
        <LoadingSpinner size="lg" className="mx-auto" />
        <p className="text-white/60 text-sm">{label}</p>
      </div>
    </div>
  )
}
