import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { type MouseEventHandler, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { useAdminDrafts } from '@/components/admin/admin-drafts'
import { categoryLabelKeys } from '@/components/admin/categories'
import { DocumentDialog } from '@/components/admin/DocumentDialog'
import { PAGE_SIZE, Pagination } from '@/components/admin/Pagination'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { DateCell } from '@/components/admin/StatusChips'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useT } from '@/i18n'
import { adminApi as api, originalFileUrl } from '@/lib/admin-api'
import { USE_MOCK } from '@/lib/supabase'
import type { Document } from '@/lib/types'
import { ApiError, CATEGORIES } from '@/lib/types'
import { cn } from '@/lib/utils'
import styles from './DocumentsPage.module.css'

function NewDocumentButton({ onClick }: { onClick: MouseEventHandler<HTMLButtonElement> }) {
  const { t } = useT()
  return (
    <Button className="h-11 min-w-[150px] justify-center whitespace-nowrap" onClick={onClick}>
      <Upload className="size-4" aria-hidden="true" />
      {t('newDocument')}
    </Button>
  )
}

const sortKeys = ['title', 'category', 'sourceFile', 'updatedAt', 'status'] as const
type SortKey = (typeof sortKeys)[number]

function SelectAllCheckbox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean
  indeterminate: boolean
  onChange: () => void
  label: string
}) {
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])

  return (
    <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className="size-4 cursor-pointer accent-primary"
      />
    </label>
  )
}

export function DocumentsPage() {
  const { t } = useT()
  const queryClient = useQueryClient()
  const searchId = useId()
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('q') ?? ''
  const category = CATEGORIES.find((c) => c === searchParams.get('category')) ?? 'all'
  const status = searchParams.get('status')
  const statusFilter =
    status === 'indexed' || status === 'indexing' || status === 'notIndexed' ? status : 'all'
  const sortKey = sortKeys.find((key) => key === searchParams.get('sort')) ?? 'updatedAt'
  const sortDir = searchParams.get('dir') === 'asc' ? 'asc' : 'desc'
  const requestedPage = Number(searchParams.get('page'))

  function updateParams(changes: Record<string, string>, resetPage = true) {
    const next = new URLSearchParams(searchParams)
    if (resetPage) next.delete('page')
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setSearchParams(next, { replace: true })
  }

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const drafts = useAdminDrafts()?.documents
  const { key: entry } = useLocation()
  // Deep links use the current document list. Restore local dialogs only on their own history entry.
  const [dialog, setDialog] = useState<{ open: boolean; doc: Document | null }>(() => {
    const resume =
      drafts &&
      !searchParams.has('doc') &&
      Array.from(drafts.values()).find((draft) => draft.entry === entry)
    return resume ? { open: true, doc: resume.doc } : { open: false, doc: null }
  })
  const [deleting, setDeleting] = useState<Document | null>(null)
  const requestedDocId = searchParams.get('doc')

  const query = useQuery({
    queryKey: ['documents'],
    queryFn: api.listDocuments,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onSuccess: (_, id) => {
      drafts?.delete(id)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success(t('documentDeleted'))
    },
    onError: () => toast.error(t('deleteFailed')),
  })

  const [failures, setFailures] = useState<{ docs: Document[]; total: number } | null>(null)
  const bulkDeleteMutation = useMutation({
    mutationFn: async (docs: Document[]) => {
      const results = await Promise.allSettled(docs.map((doc) => api.deleteDocument(doc.id)))
      return docs.filter((_, index) => results[index].status === 'rejected')
    },
    onSuccess: (failed, docs) => {
      for (const doc of docs) if (!failed.includes(doc)) drafts?.delete(doc.id)
      setSelectedIds(new Set())
      setFailures(failed.length ? { docs: failed, total: docs.length } : null)
      if (!failed.length) toast.success(t('documentsDeleted'))
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
  const original = useMutation({
    mutationFn: (doc: Document) => originalFileUrl(doc.id),
    gcTime: 0,
  })
  const allDocs = query.data ?? []
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const direction = sortDir === 'asc' ? 1 : -1
    return allDocs
      .filter(
        (doc) =>
          (term.length === 0 || doc.title.toLowerCase().includes(term)) &&
          (category === 'all' || doc.category === category) &&
          (statusFilter === 'all' || doc.status === statusFilter),
      )
      .sort((a, b) => a[sortKey].localeCompare(b[sortKey]) * direction)
  }, [allDocs, search, category, statusFilter, sortKey, sortDir])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Number.isSafeInteger(requestedPage)
    ? Math.min(pageCount, Math.max(1, requestedPage))
    : 1
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear selection when filters change
  useEffect(() => {
    setSelectedIds(new Set())
  }, [search, category, statusFilter, sortKey, sortDir, page])

  const selectedDocs = visible.filter((doc) => selectedIds.has(doc.id))
  const allSelected = visible.length > 0 && selectedDocs.length === visible.length
  const someSelected = selectedDocs.length > 0 && !allSelected

  function toggleSort(key: SortKey) {
    const ascending = sortKey === key ? sortDir === 'desc' : key !== 'updatedAt'
    updateParams({ sort: key, dir: ascending ? 'asc' : 'desc' })
  }

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(visible.map((doc) => doc.id)))
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const sortLabels = {
    title: t('title'),
    category: t('category'),
    sourceFile: t('sourceFile'),
    updatedAt: t('lastUpdated'),
    status: t('status'),
  }
  const SortIcon = sortDir === 'asc' ? ArrowUp : ArrowDown

  function sortHeader(key: SortKey) {
    const active = sortKey === key
    return (
      <TableHead
        key={key}
        aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold hover:text-foreground"
        >
          {sortLabels[key]}
          <ArrowUpDown
            className={cn(
              'size-3.5 shrink-0',
              active ? 'text-foreground' : 'text-muted-foreground',
            )}
            aria-hidden="true"
          />
        </button>
      </TableHead>
    )
  }

  function closeDialog() {
    setDialog((prev) => ({ ...prev, open: false }))
    if (requestedDocId) updateParams({ doc: '' }, false)
  }

  const requestedDoc = requestedDocId ? allDocs.find((doc) => doc.id === requestedDocId) : undefined
  const openDialog = dialog.open
    ? dialog
    : requestedDoc
      ? { open: true, doc: requestedDoc }
      : dialog

  const opener = useRef<HTMLButtonElement | null>(null)
  function openForm(button: HTMLButtonElement, doc: Document | null) {
    opener.current = button
    setDialog({ open: true, doc })
  }
  const openNew: MouseEventHandler<HTMLButtonElement> = (event) =>
    openForm(event.currentTarget, null)

  const hasFilters = search.trim().length > 0 || category !== 'all' || statusFilter !== 'all'

  // Radix SelectValue renders its `placeholder`, not the selected item's text.
  const categoryLabel =
    category === 'all'
      ? t('allCategories')
      : t(categoryLabelKeys[category as keyof typeof categoryLabelKeys])
  const statusLabel = statusFilter === 'all' ? t('allStatuses') : t(statusFilter)

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t('documents')} subtitle={t('documentsSubtitle')}>
        <NewDocumentButton onClick={openNew} />
      </AdminPageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:min-w-52">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor={searchId} className="sr-only">
            {t('searchByTitle')}
          </label>
          <Input
            id={searchId}
            type="search"
            name="q"
            autoComplete="off"
            placeholder={t('searchByTitle')}
            value={search}
            onChange={(e) => updateParams({ q: e.target.value })}
            className="h-11 pl-9"
          />
        </div>
        <Select
          value={category}
          onValueChange={(v) => updateParams({ category: v === 'all' ? '' : v })}
        >
          <SelectTrigger className="min-h-11 w-full sm:w-48" aria-label={t('category')}>
            <SelectValue placeholder={categoryLabel} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allCategories')}</SelectItem>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {t(categoryLabelKeys[cat])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => updateParams({ status: v === 'all' ? '' : v })}
        >
          <SelectTrigger className="min-h-11 w-full sm:w-44" aria-label={t('status')}>
            <SelectValue placeholder={statusLabel} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            <SelectItem value="indexed">{t('indexed')}</SelectItem>
            <SelectItem value="notIndexed">{t('notIndexed')}</SelectItem>
            <SelectItem value="indexing">{t('indexing')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {failures && (
        <div
          role="alert"
          className="space-y-2 rounded-lg border-l-4 border-destructive bg-card p-4"
        >
          <p>
            {t('partialDelete', {
              done: failures.total - failures.docs.length,
              total: failures.total,
            })}
          </p>
          <ul className="list-disc pl-5 text-sm wrap-anywhere">
            {failures.docs.map((doc) => (
              <li key={doc.id}>{doc.title}</li>
            ))}
          </ul>
          <Button
            disabled={bulkDeleteMutation.isPending}
            variant="outline"
            onClick={() => bulkDeleteMutation.mutate(failures.docs)}
          >
            {t('tryAgain')}
          </Button>
          <Button
            disabled={bulkDeleteMutation.isPending}
            variant="ghost"
            onClick={() => setFailures(null)}
          >
            {t('cancel')}
          </Button>
        </div>
      )}
      {selectedDocs.length > 0 && !failures && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-sm font-medium">
            {t('selectedCount', { count: selectedDocs.length })}
          </p>
          <Button
            variant="destructive"
            className="h-11"
            disabled={bulkDeleteMutation.isPending}
            onClick={() => setBulkDeleteOpen(true)}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {t('deleteSelected')}
          </Button>
        </div>
      )}

      <div className="@container/documents rounded-xl border border-border bg-card">
        {query.isLoading ? (
          <LoadingRows cols={6} />
        ) : query.isError ? (
          <ErrorState onRetry={() => query.refetch()} />
        ) : allDocs.length === 0 ? (
          <EmptyState
            message={t('noDocumentsYet')}
            action={<NewDocumentButton onClick={openNew} />}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            message={t('noResults')}
            action={
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  updateParams({ q: '', category: '', status: '' })
                }}
              >
                {t('clearFilters')}
              </Button>
            }
          />
        ) : (
          <Table className={styles.table}>
            <caption className="sr-only">{t('documents')}</caption>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <SelectAllCheckbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                    label={t('selectAll')}
                  />
                  <div className={styles.compactSort}>
                    <select
                      aria-label={t('sortBy')}
                      name="sort"
                      className="h-11 min-w-0 flex-1 cursor-pointer rounded-md border border-border bg-card px-2 text-sm text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      value={sortKey}
                      onChange={(event) => toggleSort(event.target.value as SortKey)}
                    >
                      {sortKeys.map((key) => (
                        <option key={key} value={key}>
                          {sortLabels[key]}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 transition-colors"
                      aria-label={t(sortDir === 'asc' ? 'sortDescending' : 'sortAscending')}
                      onClick={() => toggleSort(sortKey)}
                    >
                      <SortIcon aria-hidden="true" />
                    </Button>
                  </div>
                </TableHead>
                {sortKeys.map(sortHeader)}
                <TableHead>
                  <span className="sr-only">
                    {t('edit')} / {t('delete')}
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((doc) => (
                <TableRow key={doc.id} data-testid="document-row">
                  <TableCell className={styles.check}>
                    <label className="flex size-11 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(doc.id)}
                        onChange={() => toggleOne(doc.id)}
                        aria-label={t('selectDocument', { title: doc.title })}
                        className="size-4 cursor-pointer accent-primary"
                      />
                    </label>
                  </TableCell>
                  <TableCell
                    className={cn(
                      styles.title,
                      'min-w-40 max-w-72 whitespace-normal wrap-anywhere font-medium',
                    )}
                  >
                    {doc.title}
                  </TableCell>
                  <TableCell className={styles.category}>
                    {t(categoryLabelKeys[doc.category])}
                  </TableCell>
                  <TableCell className={cn(styles.file, 'text-muted-foreground')}>
                    {doc.sourceFile === '—' ? (
                      t('fileUnavailable')
                    ) : USE_MOCK ? (
                      <span className="block max-w-40 truncate" title={doc.sourceFile}>
                        {doc.sourceFile}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex min-h-11 max-w-full @min-[54rem]/documents:max-w-40 items-center gap-2 underline underline-offset-4 hover:text-foreground"
                        title={doc.sourceFile}
                        onClick={() => original.mutate(doc)}
                        aria-label={`${t('openOriginal')} ${doc.title}`}
                      >
                        <span className="truncate">{doc.sourceFile}</span>
                        <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </TableCell>
                  <TableCell className={styles.updated}>
                    <DateCell iso={doc.updatedAt} />
                  </TableCell>
                  <TableCell className={cn(styles.status, 'text-black dark:text-white')}>
                    {t(doc.status)}
                  </TableCell>
                  <TableCell className={styles.actions}>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 transition-colors"
                        aria-label={`${t('edit')}: ${doc.title}`}
                        onClick={(event) => openForm(event.currentTarget, doc)}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 transition-colors text-destructive-text hover:text-destructive-text"
                        aria-label={`${t('delete')}: ${doc.title}`}
                        onClick={() => setDeleting(doc)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Pagination
        label={t('documents')}
        page={page}
        pageCount={pageCount}
        onPage={(value) => updateParams({ page: String(value) }, false)}
      />
      <Dialog
        open={!original.isIdle}
        onOpenChange={(open) => {
          if (!open) original.reset()
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="wrap-anywhere pr-6">{original.variables?.title}</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {original.variables?.sourceFile}
          </DialogDescription>
          {original.isPending && <p role="status">{t('loading')}</p>}
          {original.isError && (
            <p role="alert">
              {t(
                original.error instanceof ApiError && original.error.status === 403
                  ? 'adminDenied'
                  : original.error instanceof ApiError && original.error.status === 401
                    ? 'sessionExpired'
                    : 'linkFailed',
              )}
            </p>
          )}
          {original.data && (
            <Button asChild className="h-11">
              <a href={original.data} target="_blank" rel="noopener noreferrer">
                {t('openOriginal')}
                <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {openDialog.open && (
        <DocumentDialog
          key={openDialog.doc?.id ?? 'new'}
          open
          initial={openDialog.doc}
          onReturnFocus={() => {
            const target = opener.current
            opener.current = null
            if (target?.isConnected) target.focus()
            else document.getElementById(searchId)?.focus()
          }}
          onOpenChange={(open) => open || closeDialog()}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto overscroll-contain">
          <AlertDialogHeader className="min-w-0 grid-cols-1">
            <AlertDialogTitle>{t('deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="min-w-0 wrap-anywhere">
              {deleting ? `“${deleting.title}” — ${t('deleteConfirmBody')}` : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11">{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleting) deleteMutation.mutate(deleting.id)
                setDeleting(null)
              }}
            >
              {t('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto overscroll-contain">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteSelectedTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteSelectedBody', { count: selectedDocs.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11">{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={bulkDeleteMutation.isPending}
              onClick={() => {
                bulkDeleteMutation.mutate(selectedDocs)
                setBulkDeleteOpen(false)
              }}
            >
              {t('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {hasFilters && filtered.length > 0 && (
        <p className="sr-only" aria-live="polite">
          {filtered.length} / {allDocs.length}
        </p>
      )}
    </div>
  )
}
