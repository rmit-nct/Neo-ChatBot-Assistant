import { mockApi } from './mock-api'
import { supabase, USE_MOCK } from './supabase'
import type { AdminApi, Document, EbTerm, Flag, RateLimit, Stats, UploadProgress } from './types'
import { ApiError } from './types'

const BASE = import.meta.env.VITE_API_URL ?? ''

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

async function authUpload<T>(
  path: string,
  form: FormData,
  onProgress?: UploadProgress,
): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}${path}`)
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        resolve((xhr.responseText ? JSON.parse(xhr.responseText) : undefined) as T)
      } else {
        reject(new ApiError(xhr.responseText || 'Upload failed', xhr.status))
      }
    }
    xhr.onerror = () => reject(new ApiError('Network error', 0))
    xhr.send(form)
  })
}

const httpApi: AdminApi = {
  listDocuments: () => authFetch<Document[]>('/api/admin/documents'),
  uploadDocument: (file, title, category, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    form.append('title', title)
    form.append('category', category)
    return authUpload<Document>('/api/admin/documents', form, onProgress)
  },
  updateDocument: async (id, patch, file, onProgress) => {
    let uploaded: Document | undefined
    if (file) {
      const form = new FormData()
      form.append('file', file)
      uploaded = await authUpload<Document>(`/api/admin/documents/${id}/file`, form, onProgress)
    }
    const fields = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    )
    if (Object.keys(fields).length === 0) {
      return uploaded ?? authFetch<Document>(`/api/admin/documents/${id}`)
    }
    return authFetch<Document>(`/api/admin/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(fields),
    })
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
