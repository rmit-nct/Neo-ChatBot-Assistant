import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'
import { categoryLabelKeys } from '@/components/admin/categories'
import { FileDropZone } from '@/components/admin/FileDropZone'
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
import { api } from '@/lib/api'
import type { DocCategory, Document } from '@/lib/types'
import { CATEGORIES } from '@/lib/types'

/**
 * Create a document (title + category + file) or edit one (title, category,
 * optional replacement file). Mounted only while open, so the form always
 * starts from the given document.
 */
export function DocumentDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial?: Document | null
}) {
  const { t } = useT()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [category, setCategory] = useState<DocCategory>(initial?.category ?? 'about')
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)

  const mutation = useMutation({
    mutationFn: () => {
      if (initial) {
        return api.updateDocument(
          initial.id,
          { title: title.trim(), category },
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
      onOpenChange(false)
    },
    onError: () => toast.error(t('uploadFailed')),
  })

  const titleInvalid = touched && title.trim().length === 0
  // New documents need a file; editing keeps the current one unless replaced.
  const canSubmit =
    !mutation.isPending && title.trim().length > 0 && (Boolean(file) || Boolean(initial))

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    if (!canSubmit) return
    mutation.mutate()
  }

  const busy = mutation.isPending

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{initial ? t('editDocument') : t('newDocument')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="doc-title">{t('title')}</Label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setTouched(true)}
              className="h-11"
              aria-invalid={titleInvalid}
              aria-describedby={titleInvalid ? 'doc-title-error' : undefined}
            />
            {titleInvalid && (
              <p id="doc-title-error" className="text-sm text-destructive-text">
                {t('requiredFieldsMissing')}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="doc-category">{t('category')}</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as DocCategory)}>
              <SelectTrigger id="doc-category" className="h-11 w-full">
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
              fileName={file?.name ?? initial?.sourceFile ?? null}
              fileSize={file?.size}
              canClear={Boolean(file)}
              onClear={() => setFile(null)}
              onFile={setFile}
            />
          </div>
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
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" className="h-11" disabled={!canSubmit}>
              <Upload className="size-4" aria-hidden="true" />
              {busy ? t('saving') : initial ? t('saveAndReindex') : t('uploadDocument')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
