import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Search, Trash2, Upload } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPreferences } from '@/components/admin/AdminPreferences'
import { categoryLabelKeys } from '@/components/admin/categories'
import { DocumentDialog } from '@/components/admin/DocumentDialog'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { DateCell, DocStatusChip } from '@/components/admin/StatusChips'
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
import { api } from '@/lib/api'
import type { DocStatus, Document } from '@/lib/types'
import { CATEGORIES } from '@/lib/types'

function NewDocumentButton({ onClick }: { onClick: () => void }) {
  const { t } = useT()
  return (
    <Button className="h-11 min-w-[150px] justify-center whitespace-nowrap" onClick={onClick}>
      <Upload className="size-4" aria-hidden="true" />
      {t('newDocument')}
    </Button>
  )
}

export function DocumentsPage() {
  const { t } = useT()
  const queryClient = useQueryClient()
  const searchId = useId()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const initialCategory = searchParams.get('category')
  const [category, setCategory] = useState<string>(
    initialCategory && (CATEGORIES as readonly string[]).includes(initialCategory)
      ? initialCategory
      : 'all',
  )
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all')
  // Arriving from Flagged answers (`?doc=<id>`) opens that document.
  const [dialog, setDialog] = useState<{ open: boolean; doc: Document | null }>({
    open: false,
    doc: null,
  })
  const [deleting, setDeleting] = useState<Document | null>(null)
  const requestedDocId = searchParams.get('doc')

  const query = useQuery({
    queryKey: ['documents'],
    queryFn: api.listDocuments,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success(t('documentDeleted'))
    },
    onError: () => toast.error(t('deleteFailed')),
  })

  const allDocs = query.data ?? []
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return allDocs.filter(
      (doc) =>
        (term.length === 0 || doc.title.toLowerCase().includes(term)) &&
        (category === 'all' || doc.category === category) &&
        (statusFilter === 'all' || doc.status === statusFilter),
    )
  }, [allDocs, search, category, statusFilter])

  function closeDialog() {
    setDialog((prev) => ({ ...prev, open: false }))
    if (requestedDocId) setSearchParams({}, { replace: true })
  }

  const requestedDoc = requestedDocId ? allDocs.find((doc) => doc.id === requestedDocId) : undefined
  const openDialog = dialog.open
    ? dialog
    : requestedDoc
      ? { open: true, doc: requestedDoc }
      : dialog

  const openNew = () => setDialog({ open: true, doc: null })
  const openEdit = (doc: Document) => setDialog({ open: true, doc })

  const hasFilters = search.trim().length > 0 || category !== 'all' || statusFilter !== 'all'

  // Radix SelectValue renders its `placeholder`, not the selected item's text.
  const categoryLabel =
    category === 'all'
      ? t('allCategories')
      : t(categoryLabelKeys[category as keyof typeof categoryLabelKeys])
  const statusLabel =
    statusFilter === 'all'
      ? t('allStatuses')
      : statusFilter === 'indexed'
        ? t('indexed')
        : t('indexing')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('documents')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('documentsSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminPreferences />
          <NewDocumentButton onClick={openNew} />
        </div>
      </div>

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
            placeholder={t('searchByTitle')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-9"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-11 w-full sm:w-48" aria-label={t('category')}>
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
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | DocStatus)}>
          <SelectTrigger className="h-11 w-full sm:w-44" aria-label={t('status')}>
            <SelectValue placeholder={statusLabel} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            <SelectItem value="indexed">{t('indexed')}</SelectItem>
            <SelectItem value="indexing">{t('indexing')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border border-border bg-card">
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
                  setSearch('')
                  setCategory('all')
                  setStatusFilter('all')
                }}
              >
                {t('clearFilters')}
              </Button>
            }
          />
        ) : (
          <Table>
            <caption className="sr-only">{t('documents')}</caption>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs font-semibold">{t('title')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('category')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('sourceFile')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('lastUpdated')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('status')}</TableHead>
                <TableHead>
                  <span className="sr-only">
                    {t('edit')} / {t('delete')}
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((doc) => (
                <TableRow key={doc.id} data-testid="document-row">
                  <TableCell className="min-w-40 font-medium">{doc.title}</TableCell>
                  <TableCell>{t(categoryLabelKeys[doc.category])}</TableCell>
                  <TableCell className="text-muted-foreground">{doc.sourceFile}</TableCell>
                  <TableCell>
                    <DateCell iso={doc.updatedAt} />
                  </TableCell>
                  <TableCell>
                    <DocStatusChip status={doc.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={`${t('edit')}: ${doc.title}`}
                        onClick={() => openEdit(doc)}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 text-destructive-text hover:text-destructive-text"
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

      {openDialog.open && (
        <DocumentDialog
          open
          initial={openDialog.doc}
          onOpenChange={(open) => open || closeDialog()}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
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

      {hasFilters && filtered.length > 0 && (
        <p className="sr-only" aria-live="polite">
          {filtered.length} / {allDocs.length}
        </p>
      )}
    </div>
  )
}
