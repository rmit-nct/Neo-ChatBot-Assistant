import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/i18n'

const ROW_KEYS = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']
const COL_KEYS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']

export function LoadingRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  const { t } = useT()
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-2 p-4">
      <span className="sr-only">{t('loading')}</span>
      {ROW_KEYS.slice(0, rows).map((r) => (
        <div key={r} className="flex gap-4">
          {COL_KEYS.slice(0, cols).map((c) => (
            <Skeleton key={c} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 p-10 text-center">
      <p className="text-muted-foreground">{message}</p>
      {action}
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useT()
  return (
    <div className="flex flex-col items-center gap-3 p-10 text-center">
      <p className="text-destructive-text" role="alert">
        {t('error')}
      </p>
      <Button variant="outline" onClick={onRetry} className="h-11">
        {t('tryAgain')}
      </Button>
    </div>
  )
}
