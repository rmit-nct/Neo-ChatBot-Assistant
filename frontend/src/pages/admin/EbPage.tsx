import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { useAdminDrafts } from '@/components/admin/admin-drafts'
import { EbForm } from '@/components/admin/EbForm'
import { ErrorState, LoadingRows } from '@/components/admin/States'
import { useT } from '@/i18n'
import { adminApi as api } from '@/lib/admin-api'
import type { EbTerm } from '@/lib/types'

export function EbPage() {
  const { t } = useT()
  const drafts = useAdminDrafts()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['eb'], queryFn: api.getEbTerm })

  const saveMutation = useMutation({
    mutationFn: (term: EbTerm) => api.saveEbTerm(term),
    onSuccess: (saved) => {
      if (drafts) drafts.eb = null
      queryClient.setQueryData(['eb'], saved)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success(t('ebSaved'))
    },
    onError: () => toast.error(t('error')),
  })

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t('currentEb')} subtitle={t('ebSubtitle')} />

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
