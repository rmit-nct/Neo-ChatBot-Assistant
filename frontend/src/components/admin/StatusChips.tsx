import { useT } from '@/i18n'
import { formatDate } from '@/lib/admin-dates'
import type { DocStatus, FlagStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export function DocStatusChip({ status }: { status: DocStatus }) {
  const { t } = useT()
  const indexed = status === 'indexed'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        indexed ? 'bg-success/15 text-success-text' : 'bg-brand-amber/25 text-warning',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', indexed ? 'bg-success' : 'bg-brand-amber')}
      />
      {t(status)}
    </span>
  )
}

export function FlagStatusChip({ status }: { status: FlagStatus }) {
  const { t } = useT()
  const open = status === 'open'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        open ? 'bg-destructive/10 text-destructive-text' : 'text-success-text',
      )}
    >
      {open && <span aria-hidden="true" className="size-1.5 rounded-full bg-destructive" />}
      {open ? t('open') : t('resolved')}
    </span>
  )
}

export function DateCell({ iso }: { iso: string }) {
  const { lang } = useT()
  return <time dateTime={iso}>{formatDate(iso, lang)}</time>
}
