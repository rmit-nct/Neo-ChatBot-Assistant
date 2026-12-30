import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { categoryLabelKeys } from '@/components/admin/categories'
import { FileDropZone } from '@/components/admin/FileDropZone'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useT } from '@/i18n'
import { adminApi as api } from '@/lib/admin-api'
import type { DocCategory, Document } from '@/lib/types'
import { ApiError, CATEGORIES } from '@/lib/types'
import { useAdminDrafts } from './admin-drafts'

/**
 * Create a document (title + category + file) or edit one (title, category,
 * optional replacement file). Mounted only while open, so the form always
 * starts from the given document.
 */
export function DocumentDialog({
  open,
  onOpenChange,
  onReturnFocus,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onReturnFocus?: () => void
  initial?: Document | null
}) {
  const { t } = useT()
  const queryClient = useQueryClient()
  const { key: entry } = useLocation()
  const drafts = useAdminDrafts()?.documents
  const id = initial?.id ?? null
  const [resume] = useState(() => drafts?.get(id))
  const [title, setTitle] = useState(resume?.title ?? initial?.title ?? '')
  const [category, setCategory] = useState<DocCategory>(
    resume?.category ?? initial?.category ?? 'about',
  )
  const [invalidFile, setInvalidFile] = useState(false)
  const [file, setFile] = useState<File | null>(resume?.file ?? null)
  const [progress, setProgress] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)

  const [confirm, setConfirm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const dirty =
    title !== (initial?.title ?? '') || category !== (initial?.category ?? 'about') || !!file
  function finish() {
    drafts?.delete(id)
    onOpenChange(false)
  }
  const mutation = useMutation({
    mutationFn: () => {
      if (initial) {
        return api.updateDocument(
          initial.id,
          {
            title: title.trim() === initial.title ? undefined : title.trim(),
            category: category === initial.category ? undefined : category,
          },
          file ?? undefined,
          setProgress,
        )
      }
      if (!file) throw new Error('no file')
      return api.uploadDocument(file, title.trim(), category, setProgress)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success(t(initial ? 'documentSaved' : 'documentAdded'))
      finish()
    },
    onError: () => {
      setProgress(null)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })
  const status = mutation.error instanceof ApiError ? mutation.error.status : 0
  const stored =
    status === 502 &&
    !initial &&
    mutation.error?.message.includes('was saved, but ingestion failed')
  const errors: Record<number, Parameters<typeof t>[0]> = {
    400: 'invalidDocument',
    401: 'sessionExpired',
    403: 'adminDenied',
    413: 'fileTooLarge',
    415: 'invalidFileType',
    422: 'invalidDocument',
    502: stored ? 'storedFailed' : initial && file ? 'indexFailed' : 'uploadFailed',
  }
  useEffect(() => {
    if (!dirty || stored) drafts?.delete(id)
    else drafts?.set(id, { entry, doc: initial ?? null, title, category, file })
  }, [drafts, id, entry, initial, title, category, file, dirty, stored])

  function close() {
    if (mutation.isPending) return
    if (dirty && !stored) setConfirm(true)
    else finish()
  }

  const titleInvalid = touched && (!title.trim() || title.length > 200)
  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    setSubmitted(true)
    if (!title.trim() || title.length > 200) {
      document.getElementById('doc-title')?.focus()
      return
    }
    if (invalidFile || (!initial && !file)) {
      document.getElementById('doc-file-browse')?.focus()
      return
    }
    if (mutation.isPending || stored) return
    mutation.mutate()
  }

  const busy = mutation.isPending

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogTitle>{t('leaveUnsaved')}</AlertDialogTitle>
          <AlertDialogDescription>{t('loseDocument')}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('keepEditing')}</AlertDialogCancel>
            <AlertDialogAction onClick={finish}>{t('discardChanges')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-md"
        onCloseAutoFocus={(event) => {
          if (!onReturnFocus) return
          event.preventDefault()
          onReturnFocus()
        }}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{initial ? t('editDocument') : t('newDocument')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <fieldset className="min-w-0 space-y-4" disabled={busy || stored}>
            <div className="space-y-2">
              <Label htmlFor="doc-title">{t('title')}</Label>
              <Input
                id="doc-title"
                name="title"
                autoComplete="off"
                required
                maxLength={200}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (mutation.isError) mutation.reset()
                }}
                onBlur={() => setTouched(true)}
                className="h-11"
                aria-invalid={titleInvalid}
                aria-describedby={titleInvalid ? 'doc-title-error' : undefined}
              />
              {titleInvalid && (
                <p role="alert" id="doc-title-error" className="text-sm text-destructive-text">
                  {t(title.length > 200 ? 'titleLimit' : 'titleRequired')}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-category">{t('category')}</Label>
              <Select
                name="category"
                value={category}
                onValueChange={(v) => setCategory(v as DocCategory)}
              >
                <SelectTrigger id="doc-category" className="min-h-11 w-full">
                  <SelectValue placeholder={t(categoryLabelKeys[category])} />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t(categoryLabelKeys[cat])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-file">{initial ? t('replaceFile') : t('sourceFile')}</Label>
              <FileDropZone
                inputId="doc-file"
                onInvalidChange={(invalid) => {
                  setInvalidFile(invalid)
                  if (invalid) setFile(null)
                }}
                fileName={file?.name ?? initial?.sourceFile ?? null}
                fileSize={file?.size}
                canClear={Boolean(file)}
                onClear={() => setFile(null)}
                onFile={(file) => {
                  setFile(file)
                  mutation.reset()
                }}
              />
            </div>
          </fieldset>
          {progress !== null && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {t('uploadProgress', { percent: progress })}
              </p>
              <progress
                className="h-2 w-full overflow-hidden rounded-full"
                max={100}
                value={progress}
                aria-label={t('uploadProgress', { percent: progress })}
              />
            </div>
          )}
          {submitted && !invalidFile && !file && !initial && (
            <p role="alert" className="text-sm text-destructive-text">
              {t('missingFile')}
            </p>
          )}
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive-text">
              {t(errors[status] ?? 'uploadFailed')}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={close}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" className="h-11" disabled={busy || stored}>
              <Upload className="size-4" aria-hidden="true" />
              {busy ? t('saving') : initial ? t('saveDocument') : t('uploadDocument')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
