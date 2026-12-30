import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { signOut, useSession } from '@/hooks/useSession'
import { useT } from '@/i18n'
import { verifyAdmin } from '@/lib/admin-api'
import { USE_MOCK } from '@/lib/supabase'
import { ApiError } from '@/lib/types'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
})

export default function AdminAuthRoute() {
  return (
    <QueryClientProvider client={queryClient}>
      <RequireAuth />
    </QueryClientProvider>
  )
}

export function RequireAuth() {
  const { session, loading } = useSession()
  const location = useLocation()

  const { t } = useT()
  const userId = session?.user.id
  const membership = useQuery({
    queryKey: ['admin-membership', userId],
    queryFn: () => verifyAdmin(userId ?? ''),
    enabled: !!session && !USE_MOCK,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  })

  if (loading || (session && !USE_MOCK && membership.isPending)) {
    return (
      <div
        className="flex min-h-svh items-center justify-center bg-background p-6"
        aria-busy="true"
      >
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-10 rounded-lg" />
          <Skeleton className="h-10 rounded-lg" />
          <Skeleton className="h-11 rounded-lg" />
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (!USE_MOCK && (membership.isError || !userId || membership.data !== userId)) {
    const status = membership.error instanceof ApiError ? membership.error.status : 0
    return (
      <main data-admin-ui="" className="mx-auto max-w-md space-y-4 px-5 py-16">
        <h1 className="text-xl font-semibold">{t('admin')}</h1>
        <p role="alert">
          {t(
            status === 403 ? 'adminDenied' : status === 401 ? 'sessionExpired' : 'adminCheckFailed',
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button disabled={membership.isFetching} onClick={() => membership.refetch()}>
            {t('tryAgain')}
          </Button>
          <Button variant="outline" onClick={() => signOut()}>
            {t('signOut')}
          </Button>
        </div>
      </main>
    )
  }
  return <AdminQueries key={userId ?? 'demo'} />
}

// Keep cached documents, drafts and signed file links scoped to this authorized session.
function AdminQueries() {
  const parent = useQueryClient()
  const [client] = useState(() => new QueryClient({ defaultOptions: parent.getDefaultOptions() }))
  return (
    <QueryClientProvider client={client}>
      <Outlet />
    </QueryClientProvider>
  )
}
