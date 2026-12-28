import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RefObject } from 'react'
import { useOutletContext } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminPreferences } from '@/components/admin/AdminPreferences'
import { EbForm } from '@/components/admin/EbForm'
import { ErrorState, LoadingRows } from '@/components/admin/States'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import type { EbTerm } from '@/lib/types'

export function EbPage() {
  const { t } = useT()
  const draft = useOutletContext<RefObject<EbTerm | null> | null>()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['eb'], queryFn: api.getEbTerm })

  const saveMutation = useMutation({
    mutationFn: (term: EbTerm) => api.saveEbTerm(term),
    onSuccess: (saved) => {
      if (draft) draft.current = null
      queryClient.setQueryData(['eb'], saved)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success(t('ebSaved'))
    },
    onError: () => toast.error(t('error')),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('currentEb')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('ebSubtitle')}</p>
        </div>
        <AdminPreferences />
      </div>

      {query.isLoading ? (
        <div className="rounded-xl border border-border bg-card" aria-busy="true">
          <LoadingRows cols={4} />
        </div>
      ) : query.isError || !query.data ? (
        <div className="rounded-xl border border-border bg-card">
          <ErrorState onRetry={() => query.refetch()} />
        </div>
      ) : (
        // Only remount on a *new* term, not after saving the current one: a new
        // key would wipe the "fill the required fields" errors the user just triggered.
        <EbForm
          key={`${query.data.term}|${query.data.effectiveFrom}`}
          initial={query.data}
          saving={saveMutation.isPending}
          onSave={(term) => saveMutation.mutate(term)}
        />
      )}
    </div>
  )
}
