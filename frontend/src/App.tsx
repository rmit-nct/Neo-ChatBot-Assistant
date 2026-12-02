import { AdminPage } from '@/features/admin/AdminPage'
import { ChatPage } from '@/features/chat/ChatPage'

// Minimal path switch for the skeleton. Swap for a real router when admin pages grow.
export default function App() {
  return window.location.pathname.startsWith('/admin') ? <AdminPage /> : <ChatPage />
}
