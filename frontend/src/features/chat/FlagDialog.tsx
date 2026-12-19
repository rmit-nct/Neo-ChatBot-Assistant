import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/i18n'

export type FlagReason = 'wrong' | 'outdated' | 'other'

const COMMENT_LIMIT = 1000

/**
 * Asks the visitor why an answer is wrong before sending an anonymous report.
 * Mounted only while open, so every report starts from a clean form.
 */
export function FlagDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Resolves true when the report was accepted and the dialog can close. */
  onSubmit: (reason: FlagReason, comment: string) => Promise<boolean>
}) {
  const { t } = useT()
  const [reason, setReason] = useState<FlagReason>('wrong')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    let accepted = false
    try {
      accepted = await onSubmit(reason, comment.trim())
    } finally {
      setSubmitting(false)
    }
    if (accepted) onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('flagDialogTitle')}</DialogTitle>
          <DialogDescription>{t('flagDialogDescription')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="flag-reason">{t('flagReasonLabel')}</Label>
            <Select value={reason} onValueChange={(value) => setReason(value as FlagReason)}>
              <SelectTrigger id="flag-reason" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="wrong">{t('flagReasonWrong')}</SelectItem>
                <SelectItem value="outdated">{t('flagReasonOutdated')}</SelectItem>
                <SelectItem value="other">{t('flagReasonOther')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="flag-comment">{t('flagCommentLabel')}</Label>
              <span className="text-xs text-muted-foreground">
                {t('flagCommentCount', { count: comment.length })}
              </span>
            </div>
            <Textarea
              id="flag-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={COMMENT_LIMIT}
              rows={4}
              placeholder={t('flagCommentPlaceholder')}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" className="h-11" disabled={submitting}>
              {submitting ? t('saving') : t('flagSubmit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
