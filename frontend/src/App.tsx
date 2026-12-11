import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminShell } from '@/components/admin/AdminShell'
import { RequireAuth } from '@/components/admin/RequireAuth'
import { Toaster } from '@/components/ui/sonner'
import { ChatPage } from '@/features/chat/ChatPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { DocumentsPage } from '@/pages/admin/DocumentsPage'
import { EbPage } from '@/pages/admin/EbPage'
import { FlagsPage } from '@/pages/admin/FlagsPage'
import { LoginPage } from '@/pages/admin/LoginPage'

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<ChatPage />} />
        <Route path="/admin/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AdminShell />}>
            <Route path="/admin" element={<Navigate to="/admin/documents" replace />} />
            <Route path="/admin/documents" element={<DocumentsPage />} />
            <Route path="/admin/eb" element={<EbPage />} />
            <Route path="/admin/flags" element={<FlagsPage />} />
            <Route path="/admin/dashboard" element={<DashboardPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="bottom-right" />
    </>
  )
}
