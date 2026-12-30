import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/i18n'
import { adminApi as api } from '@/lib/admin-api'
import type { RateLimit } from '@/lib/types'
import { useAdminDrafts } from './admin-drafts'
import { ErrorState } from './States'

function RateLimitForm({ initial }: { initial: RateLimit }) {
  const { t } = useT()
  const queryClient = useQueryClient()
  // Untouched fields follow the server. Keep typed values across background refetches.
  const drafts = useAdminDrafts()
  const [draft, setDraft] = useState<Partial<Record<keyof RateLimit, string>>>(
    () => drafts?.limit ?? {},
  )
  const questions = draft.questions ?? String(initial.questions)
  const perMinutes = draft.perMinutes ?? String(initial.perMinutes)

  function edit(field: keyof RateLimit, value: string) {
    setDraft((prev) => ({
      ...prev,
      [field]: value === String(initial[field]) ? undefined : value,
    }))
  }

  const mutation = useMutation({
    mutationFn: (limit: RateLimit) => api.saveRateLimit(limit),
    onSuccess: (saved) => {
      if (drafts) drafts.limit = null
      queryClient.setQueryData(['rate-limit'], saved)
      setDraft({})
      toast.success(t('limitSaved'))
    },
    onError: () => toast.error(t('error')),
  })

  const q = Number(questions)
  const m = Number(perMinutes)
  const valid = Number.isSafeInteger(q) && q >= 1 && Number.isSafeInteger(m) && m >= 1
  const changed = q !== initial.questions || m !== initial.perMinutes
  useEffect(() => {
    if (drafts) drafts.limit = changed ? draft : null
  }, [changed, draft, drafts])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!valid || !changed || mutation.isPending) return
    mutation.mutate({ questions: q, perMinutes: m })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        <div className="space-y-2">
          <Label htmlFor="rl-questions">{t('questions')}</Label>
          <Input
            id="rl-questions"
            name="questions"
            autoComplete="off"
            aria-describedby={!Number.isSafeInteger(q) || q < 1 ? 'limit-error' : undefined}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={questions}
            disabled={mutation.isPending}
            onChange={(e) => edit('questions', e.target.value)}
            className="h-11 w-full border-muted-foreground sm:w-32"
            aria-invalid={!Number.isSafeInteger(q) || q < 1}
            aria-required="true"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rl-minutes">{t('perMinutes')}</Label>
          <Input
            id="rl-minutes"
            name="minutes"
            autoComplete="off"
            aria-describedby={!Number.isSafeInteger(m) || m < 1 ? 'limit-error' : undefined}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={perMinutes}
            disabled={mutation.isPending}
            onChange={(e) => edit('perMinutes', e.target.value)}
            className="h-11 w-full border-muted-foreground sm:w-32"
            aria-invalid={!Number.isSafeInteger(m) || m < 1}
            aria-required="true"
          />
        </div>
      </div>
      {!valid && (
        <p className="text-sm text-destructive-text" role="alert" id="limit-error">
          {t('positiveInteger')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11" disabled={!valid || !changed || mutation.isPending}>
          {mutation.isPending ? t('saving') : t('saveLimit')}
        </Button>
        {changed && (
          <Button
            type="button"
            className="h-11"
            variant="ghost"
            disabled={mutation.isPending}
            onClick={() => setDraft({})}
          >
            {t('discardChanges')}
          </Button>
        )}
      </div>
    </form>
  )
}

export function RateLimitCard() {
  const { t } = useT()
  const query = useQuery({
    queryKey: ['rate-limit'],
    queryFn: api.getRateLimit,
  })

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="mb-4 text-base font-semibold">{t('rateLimitTitle')}</h2>
      {query.isLoading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-11 w-32" />
          <Skeleton className="h-11 w-24" />
        </div>
      ) : !query.data ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : (
        <>
          <RateLimitForm initial={query.data} />
          {query.isRefetchError && <ErrorState onRetry={() => query.refetch()} />}
        </>
      )}
    </section>
  )
}
