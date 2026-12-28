import { mockApi } from './mock-api'
import { supabase, USE_MOCK } from './supabase'
import type {
  AdminApi,
  DocCategory,
  Document,
  EbTerm,
  Flag,
  RateLimit,
  Stats,
  UploadProgress,
} from './types'
import { ApiError } from './types'

const BASE = import.meta.env.VITE_API_URL ?? ''

type ApiCategory = Exclude<DocCategory, 'EB'> | 'eb'

interface ApiDocument {
  id: string
  title: string
  category: ApiCategory
  source_path: string | null
  updated_at: string
  chunk_count: number
}

function apiCategory(category: DocCategory): ApiCategory {
  return category === 'EB' ? 'eb' : category
}

function toDocument(row: ApiDocument): Document {
  return {
    id: row.id,
    title: row.title,
    category: row.category === 'eb' ? 'EB' : row.category,
    sourceFile: row.source_path?.split('/').pop() || '—',
    updatedAt: row.updated_at,
    // Failed ingestion can leave a stored file with no searchable passages.
    status: row.chunk_count > 0 ? 'indexed' : 'notIndexed',
  }
}

async function authFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  const isForm = init?.body instanceof FormData
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    },
  })
  if (!res.ok) {
    const message = await res
      .clone()
      .text()
      .catch(() => '')
    throw new ApiError(message || `Request failed: ${res.status}`, res.status)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

async function uploadDocumentFile(
  method: 'POST' | 'PUT',
  path: string,
  form: FormData,
  onProgress?: UploadProgress,
): Promise<Document> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return new Promise<Document>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, `${BASE}${path}`)
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        try {
          resolve(toDocument(JSON.parse(xhr.responseText)))
        } catch {
          reject(new ApiError('Invalid document response', xhr.status))
        }
      } else {
        reject(new ApiError(xhr.responseText || 'Upload failed', xhr.status))
      }
    }
    xhr.onerror = () => reject(new ApiError('Network error', 0))
    xhr.send(form)
  })
}

export async function verifyAdmin(userId: string) {
  const admin = await authFetch<{ id: string }>('/api/admin/me')
  if (!admin?.id || admin.id !== userId) throw new ApiError('Access denied', 403)
  return admin.id
}

export async function originalFileUrl(id: string) {
  const result = await authFetch<{ url: string }>(
    `/api/admin/documents/${encodeURIComponent(id)}/file`,
  )
  const url = new URL(result.url)
  if (!['https:', 'http:'].includes(url.protocol)) throw new ApiError('Invalid file URL')
  return url.href
}

const httpApi: AdminApi = {
  listDocuments: () =>
    authFetch<ApiDocument[]>('/api/admin/documents').then((rows) => rows.map(toDocument)),
  uploadDocument: (file, title, category, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    form.append('title', title)
    form.append('category', apiCategory(category))
    return uploadDocumentFile('POST', '/api/admin/documents', form, onProgress)
  },
  updateDocument: async (id, patch, file, onProgress) => {
    let uploaded: Document | undefined
    if (file) {
      const form = new FormData()
      form.append('file', file)
      uploaded = await uploadDocumentFile(
        'PUT',
        `/api/admin/documents/${id}/file`,
        form,
        onProgress,
      )
    }
    const path = `/api/admin/documents/${id}`
    if (patch.title === undefined && patch.category === undefined) {
      return uploaded ?? authFetch<ApiDocument>(path).then(toDocument)
    }
    return authFetch<ApiDocument>(path, {
      method: 'PATCH',
      body: JSON.stringify({
        title: patch.title,
        category: patch.category === undefined ? undefined : apiCategory(patch.category),
      }),
    }).then(toDocument)
  },
  deleteDocument: async (id) => {
    await authFetch<void>(`/api/admin/documents/${id}`, { method: 'DELETE' })
  },
  getEbTerm: () => authFetch<EbTerm>('/api/admin/eb'),
  saveEbTerm: (term) =>
    authFetch<EbTerm>('/api/admin/eb', {
      method: 'PUT',
      body: JSON.stringify(term),
    }),
  listFlags: () => authFetch<Flag[]>('/api/admin/flags'),
  resolveFlag: (id) =>
    authFetch<Flag>(`/api/admin/flags/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved' }),
    }),
  getStats: (range) => authFetch<Stats>(`/api/admin/stats?range=${range}`),
  getRateLimit: () => authFetch<RateLimit>('/api/admin/settings/rate-limit'),
  saveRateLimit: (limit) =>
    authFetch<RateLimit>('/api/admin/settings/rate-limit', {
      method: 'PUT',
      body: JSON.stringify(limit),
    }),
}

export const adminApi: AdminApi = USE_MOCK ? mockApi : httpApi
