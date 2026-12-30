import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { ChatPage } from '@/features/chat/ChatPage'
import { useT } from '@/i18n'

const AdminAuthRoute = lazy(() => import('@/components/admin/RequireAuth'))
const AdminShell = lazy(() =>
  import('@/components/admin/AdminShell').then((m) => ({ default: m.AdminShell })),
)
const DashboardPage = lazy(() =>
  import('@/pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const DocumentsPage = lazy(() =>
  import('@/pages/admin/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
)
const EbPage = lazy(() => import('@/pages/admin/EbPage').then((m) => ({ default: m.EbPage })))
const FlagsPage = lazy(() =>
  import('@/pages/admin/FlagsPage').then((m) => ({ default: m.FlagsPage })),
)
const LoginPage = lazy(() =>
  import('@/pages/admin/LoginPage').then((m) => ({ default: m.LoginPage })),
)

function AdminRoutes() {
  const { t } = useT()
  return (
    <Suspense
      fallback={
        <p role="status" className="p-6 text-sm text-muted-foreground">
          {t('loading')}
        </p>
      }
    >
      <Outlet />
    </Suspense>
  )
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<ChatPage />} />
        <Route element={<AdminRoutes />}>
          <Route path="/admin/login" element={<LoginPage />} />
          <Route element={<AdminAuthRoute />}>
            <Route element={<AdminShell />}>
              <Route path="/admin" element={<Navigate to="/admin/documents" replace />} />
              <Route path="/admin/documents" element={<DocumentsPage />} />
              <Route path="/admin/eb" element={<EbPage />} />
              <Route path="/admin/flags" element={<FlagsPage />} />
              <Route path="/admin/dashboard" element={<DashboardPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="bottom-right" />
    </>
  )
}
