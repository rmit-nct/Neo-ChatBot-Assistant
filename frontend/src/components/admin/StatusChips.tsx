import { useT } from '@/i18n'
import { formatDate } from '@/lib/admin-dates'
import type { FlagStatus } from '@/lib/types'

export function FlagStatusText({ status }: { status: FlagStatus }) {
  const { t } = useT()
  return <span className="text-sm text-black dark:text-white">{t(status)}</span>
}

export function DateCell({ iso }: { iso: string }) {
  const { lang } = useT()
  return <time dateTime={iso}>{formatDate(iso, lang)}</time>
}
