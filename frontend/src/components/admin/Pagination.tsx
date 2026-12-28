import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
export const PAGE_SIZE = 20
export function Pagination({
  label,
  page,
  pageCount,
  onPage,
}: {
  label: string
  page: number
  pageCount: number
  onPage: (page: number) => void
}) {
  const { t } = useT()
  if (pageCount <= 1) return null
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-3">
      <Button
        variant="outline"
        className="h-11"
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        {t('previousPage')}
      </Button>
      <span aria-live="polite" className="text-sm tabular-nums">
        {t('pageOf', { page, total: pageCount })}
      </span>
      <Button
        variant="outline"
        className="h-11"
        disabled={page === pageCount}
        onClick={() => onPage(page + 1)}
      >
        {t('nextPage')}
      </Button>
    </nav>
  )
}
