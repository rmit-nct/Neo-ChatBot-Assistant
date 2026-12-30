import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, FileText, Info, Search } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { PAGE_SIZE, Pagination } from '@/components/admin/Pagination'
import { SegmentedControl } from '@/components/admin/SegmentedControl'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { DateCell, FlagStatusText } from '@/components/admin/StatusChips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useT } from '@/i18n'
import { adminApi as api } from '@/lib/admin-api'
import type { Flag, FlagStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import styles from './FlagsPage.module.css'

type FlagFilter = 'all' | FlagStatus

export function FlagsPage() {
  const { t } = useT()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['flags'], queryFn: api.listFlags })
  const [searchParams, setSearchParams] = useSearchParams()
  const { key: entry } = useLocation()
  const status = searchParams.get('status')
  const statusFilter: FlagFilter = status === 'open' || status === 'resolved' ? status : 'all'
  const search = searchParams.get('q') ?? ''
  function filter(q: string, value: FlagFilter, page = 1) {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    if (value !== 'all') next.set('status', value)
    if (page > 1) next.set('page', String(page))
    setSearchParams(next, { replace: true })
  }
  const searchId = useId()
  const detailId = useId()
  const selectedButton = useRef<HTMLButtonElement>(null)
  const detailRef = useRef<HTMLElement | null>(null)

  const resolveMutation = useMutation({
    mutationFn: ({ id }: { id: string; entry: string }) => api.resolveFlag(id),
    onSuccess: (resolved) => {
      queryClient.setQueryData<Flag[]>(['flags'], (current) =>
        current?.map((flag) => (flag.id === resolved.id ? resolved : flag)),
      )
      queryClient.invalidateQueries({ queryKey: ['flags'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      toast.success(t('resolved'))
    },
    onError: () => toast.error(t('error')),
  })

  const flags = query.data ?? []
  const counts = {
    all: flags.length,
    open: flags.filter((f) => f.status === 'open').length,
    resolved: flags.filter((f) => f.status === 'resolved').length,
  }
  const term = search.trim().toLowerCase()
  const filteredFlags = flags.filter(
    (f) =>
      (statusFilter === 'all' || f.status === statusFilter) &&
      (term.length === 0 ||
        [f.question, f.answer, f.documentTitle, f.section ?? '', f.comment ?? ''].some((value) =>
          value.toLowerCase().includes(term),
        )),
  )
  const selectedId = searchParams.get('flag')
  const index = filteredFlags.findIndex((f) => f.id === selectedId)
  const requested = Number(searchParams.get('page'))
  const pageCount = Math.max(1, Math.ceil(filteredFlags.length / PAGE_SIZE))
  const page =
    index >= 0
      ? Math.floor(index / PAGE_SIZE) + 1
      : Number.isSafeInteger(requested)
        ? Math.min(pageCount, Math.max(1, requested))
        : 1
  const visible = filteredFlags.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const selected =
    selectedId === null
      ? (visible.find((f) => f.status === 'open') ?? visible[0])
      : visible.find((f) => f.id === selectedId)
  const missing = selectedId !== null && !selected

  // Never move focus or rewrite filters if the admin navigated during the request.
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (resolveMutation.isSuccess && resolveMutation.variables.entry === entry) {
      resolveMutation.reset()
      if (missing) {
        const next = new URLSearchParams(searchParams)
        next.delete('flag')
        next.set('page', String(page))
        restoreFocus.current = true
        setSearchParams(next, { replace: true })
        return
      }
      restoreFocus.current = true
    }
    if (restoreFocus.current && !missing) {
      restoreFocus.current = false
      const target = selectedButton.current ?? document.getElementById(searchId)
      target?.focus()
    }
  }, [entry, missing, page, resolveMutation, searchId, searchParams, setSearchParams])

  function backToList() {
    const target = selectedButton.current ?? document.getElementById(searchId)
    target?.focus()
  }

  function select(flag: Flag, keyboard: boolean) {
    const next = new URLSearchParams(searchParams)
    next.set('flag', flag.id)
    next.set('page', String(page))
    setSearchParams(next, { replace: true })
    if (keyboard || window.innerWidth < 1280) {
      requestAnimationFrame(() => {
        const panel = detailRef.current
        if (!panel) return
        panel.focus({ preventScroll: true })
        panel.scrollIntoView({
          behavior:
            keyboard || window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
          block: panel.clientHeight > window.innerHeight ? 'start' : 'nearest',
        })
      })
    }
  }

  const header = <AdminPageHeader title={t('flags')} subtitle={t('flagsSubtitle')} />

  const statusControl = flags.length > 0 && (
    <SegmentedControl<FlagFilter>
      label={t('status')}
      value={statusFilter}
      onChange={(value) => filter(search, value)}
      options={[
        {
          value: 'all',
          label: (
            <span className="inline-flex items-center gap-1.5">
              {t('allFlags')}
              <span aria-hidden="true" className="text-xs tabular-nums opacity-70">
                {counts.all}
              </span>
            </span>
          ),
        },
        {
          value: 'open',
          label: (
            <span className="inline-flex items-center gap-1.5">
              {t('openFlags')}
              <span aria-hidden="true" className="text-xs tabular-nums opacity-70">
                {counts.open}
              </span>
            </span>
          ),
        },
        {
          value: 'resolved',
          label: (
            <span className="inline-flex items-center gap-1.5">
              {t('resolved')}
              <span aria-hidden="true" className="text-xs tabular-nums opacity-70">
                {counts.resolved}
              </span>
            </span>
          ),
        },
      ]}
    />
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
          <EmptyState message={t(missing ? 'flagUnavailable' : 'noFlagsYet')} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {header}
      <div
        className={cn(
          'grid gap-6',
          filteredFlags.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_420px]',
        )}
      >
        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <label htmlFor={searchId} className="sr-only">
                {t('searchFlags')}
              </label>
              <Input
                id={searchId}
                type="search"
                name="q"
                autoComplete="off"
                placeholder={t('searchFlags')}
                value={search}
                onChange={(e) => filter(e.target.value, statusFilter)}
                className="h-11 pl-9"
              />
            </div>
            {statusControl}
          </div>
          <div className="min-w-0">
            {filteredFlags.length === 0 ? (
              <div className="rounded-xl border border-border bg-card">
                <EmptyState
                  message={t(missing ? 'flagUnavailable' : 'noFlags')}
                  action={
                    <Button
                      variant="outline"
                      className="h-11"
                      onClick={() => {
                        filter('', 'all')
                      }}
                    >
                      {t('clearFilters')}
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="@container/flags rounded-xl border border-border bg-card">
                <Table className={styles.table}>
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
                    {visible.map((flag) => {
                      const isSelected = selected?.id === flag.id
                      return (
                        <TableRow
                          key={flag.id}
                          data-state={isSelected ? 'selected' : undefined}
                          className={cn(isSelected && 'bg-sidebar-accent')}
                        >
                          <TableCell className="min-w-44 max-w-64 whitespace-normal wrap-anywhere font-medium">
                            <button
                              type="button"
                              ref={isSelected ? selectedButton : undefined}
                              aria-controls={detailId}
                              onClick={(event) => select(flag, event.detail === 0)}
                              aria-pressed={isSelected}
                              className="flex min-h-11 w-full items-center rounded-md text-left underline-offset-4 hover:underline"
                            >
                              {flag.question}
                            </button>
                          </TableCell>
                          <TableCell
                            className={cn(styles.source, 'max-w-48 truncate text-muted-foreground')}
                          >
                            {flag.documentTitle}
                          </TableCell>
                          <TableCell>
                            <FlagStatusText status={flag.status} />
                          </TableCell>
                          <TableCell className={styles.date}>
                            <DateCell iso={flag.flaggedAt} />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                <Pagination
                  label={t('flags')}
                  page={page}
                  pageCount={pageCount}
                  onPage={(value) => filter(search, statusFilter, value)}
                />
              </div>
            )}
          </div>
        </div>

        {filteredFlags.length > 0 && (
          <aside
            id={detailId}
            ref={detailRef}
            tabIndex={-1}
            aria-label={t('flagDetails')}
            aria-describedby={selected ? `${detailId}-question` : undefined}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                backToList()
              }
            }}
            className="h-fit min-w-0 scroll-my-4 space-y-4 rounded-xl border border-border bg-card p-4 wrap-anywhere sm:p-6"
          >
            {selected ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive-text">
                    {t('flagCountLabel', { count: selected.flagCount })}
                  </span>
                  <FlagStatusText status={selected.status} />
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-auto h-11 px-2 transition-colors"
                    onClick={backToList}
                  >
                    <ArrowLeft aria-hidden="true" />
                    {t('backToFlags')}
                  </Button>
                </div>
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-muted-foreground">
                    {t('question')}
                  </h2>
                  <p id={`${detailId}-question`} className="font-medium text-pretty">
                    {selected.question}
                  </p>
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
                    to={`/admin/documents?doc=${encodeURIComponent(selected.documentId)}`}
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
                    <Link to={`/admin/documents?doc=${encodeURIComponent(selected.documentId)}`}>
                      {t('fixTheDocument')}
                    </Link>
                  </Button>
                  {selected.status === 'open' && (
                    <Button
                      className="h-11 flex-1"
                      disabled={resolveMutation.isPending}
                      onClick={() => resolveMutation.mutate({ id: selected.id, entry })}
                    >
                      <Check className="size-4" aria-hidden="true" />
                      {resolveMutation.isPending ? t('saving') : t('markAsResolved')}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <p role="status" className="text-muted-foreground">
                {t('flagUnavailable')}
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
