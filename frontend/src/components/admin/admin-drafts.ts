import { useOutletContext } from 'react-router-dom'
import type { DocCategory, Document, EbTerm, RateLimit } from '@/lib/types'

interface DocumentDraft {
  entry: string
  doc: Document | null
  title: string
  category: DocCategory
  file: File | null
}

// One instance per signed-in shell. Never put selected files or draft text in browser storage.
export interface AdminDrafts {
  eb: EbTerm | null
  documents: Map<string | null, DocumentDraft>
  limit: Partial<Record<keyof RateLimit, string>> | null
}

export function useAdminDrafts() {
  return useOutletContext<AdminDrafts | null>()
}
