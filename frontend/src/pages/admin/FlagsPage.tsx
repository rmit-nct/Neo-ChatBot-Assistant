import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, FileText, Info } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPreferences } from '@/components/admin/AdminPreferences'
import { SegmentedControl } from '@/components/admin/SegmentedControl'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { DateCell, FlagStatusChip } from '@/components/admin/StatusChips'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import type { Flag, FlagStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

type FlagFilter = 'all' | FlagStatus

export function FlagsPage() {
  const { t } = useT()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['flags'], queryFn: api.listFlags })
  const [searchParams, setSearchParams] = useSearchParams()
  const [statusFilter, setStatusFilter] = useState<FlagFilter>('all')
  const detailRef = useRef<HTMLElement | null>(null)

  const resolveMutation = useMutation({
    mutationFn: (id: string) => api.resolveFlag(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flags'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      toast.success(t('resolved'))
    },
    onError: () => toast.error(t('error')),
  })

  const flags = query.data ?? []
  const filteredFlags =
    statusFilter === 'all' ? flags : flags.filter((f) => f.status === statusFilter)
  const selectedId = searchParams.get('flag')
  const selected: Flag | undefined =
    filteredFlags.find((f) => f.id === selectedId) ??
    filteredFlags.find((f) => f.status === 'open') ??
    filteredFlags[0]

  function select(flag: Flag) {
    setSearchParams({ flag: flag.id }, { replace: true })
    if (window.innerWidth < 1280) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        })
      })
    }
  }

  const header = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold">{t('flags')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('flagsSubtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AdminPreferences />
        {flags.length > 0 && (
          <SegmentedControl<FlagFilter>
            label={t('status')}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: t('allFlags') },
              { value: 'open', label: t('openFlags') },
              { value: 'resolved', label: t('resolved') },
            ]}
          />
        )}
      </div>
    </div>
  )

  if (query.isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        {header}
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <div className="rounded-xl border border-border bg-card">
            <LoadingRows cols={4} />
          </div>
          <div className="rounded-xl border border-border bg-card">
            <LoadingRows cols={2} />
          </div>
        </div>
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-xl border border-border bg-card">
          <ErrorState onRetry={() => query.refetch()} />
        </div>
      </div>
    )
  }

  if (flags.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-xl border border-border bg-card">
          <EmptyState message={t('noFlagsYet')} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {header}
      {filteredFlags.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            message={t('noFlags')}
            action={
              <Button variant="outline" className="h-11" onClick={() => setStatusFilter('all')}>
                {t('clearFilters')}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0 rounded-xl border border-border bg-card">
            <Table>
              <caption className="sr-only">{t('flagsTableCaption')}</caption>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold">{t('question')}</TableHead>
                  <TableHead className="text-xs font-semibold">{t('citedSource')}</TableHead>
                  <TableHead className="text-xs font-semibold">{t('status')}</TableHead>
                  <TableHead className="text-xs font-semibold">{t('lastUpdated')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFlags.map((flag) => {
                  const isSelected = selected?.id === flag.id
                  return (
                    <TableRow
                      key={flag.id}
                      data-state={isSelected ? 'selected' : undefined}
                      className={cn(isSelected && 'bg-sidebar-accent')}
                    >
                      <TableCell className="min-w-44 max-w-64 whitespace-normal font-medium">
                        <button
                          type="button"
                          onClick={() => select(flag)}
                          aria-pressed={isSelected}
                          className="flex min-h-11 w-full items-center rounded-md text-left underline-offset-4 hover:underline"
                        >
                          {flag.question}
                        </button>
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-muted-foreground">
                        {flag.documentTitle}
                      </TableCell>
                      <TableCell>
                        <FlagStatusChip status={flag.status} />
                      </TableCell>
                      <TableCell>
                        <DateCell iso={flag.flaggedAt} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          <aside
            ref={detailRef}
            aria-label={t('selectFlag')}
            className="h-fit space-y-4 rounded-xl border border-border bg-card p-6"
          >
            {selected ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive-text">
                    {t('flagCountLabel', { count: selected.flagCount })}
                  </span>
                  <FlagStatusChip status={selected.status} />
                </div>
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-muted-foreground">
                    {t('question')}
                  </h2>
                  <p className="font-medium">{selected.question}</p>
                </div>
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-muted-foreground">
                    {t('answerGiven')}
                  </h2>
                  <p className="text-sm leading-relaxed">{selected.answer}</p>
                </div>
                {selected.comment && (
                  <div>
                    <h2 className="mb-1 text-sm font-semibold text-muted-foreground">
                      {t('visitorComment')}
                    </h2>
                    <p className="rounded-lg bg-muted p-3 text-sm">{selected.comment}</p>
                  </div>
                )}
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-muted-foreground">
                    {t('citedSource')}
                  </h2>
                  <Link
                    to={`/admin/documents?doc=${selected.documentId}`}
                    className="flex min-h-11 items-center gap-2 rounded-lg bg-brand-steel/10 p-3 text-sm font-medium underline-offset-4 hover:underline"
                  >
                    <FileText className="size-4 shrink-0 text-brand-steel" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{selected.documentTitle}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {selected.section || t('noSection')}
                    </span>
                  </Link>
                </div>
                <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {t('flagsAnonymous')}
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button variant="outline" className="h-11 flex-1" asChild>
                    <Link to={`/admin/documents?doc=${selected.documentId}`}>
                      {t('fixTheDocument')}
                    </Link>
                  </Button>
                  {selected.status === 'open' && (
                    <Button
                      className="h-11 flex-1"
                      disabled={resolveMutation.isPending}
                      onClick={() => resolveMutation.mutate(selected.id)}
                    >
                      <Check className="size-4" aria-hidden="true" />
                      {resolveMutation.isPending ? t('saving') : t('markAsResolved')}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">{t('selectFlag')}</p>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
