import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminApi } from './admin-api'

vi.mock('./supabase', () => ({
  USE_MOCK: false,
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: 'test-token' } } }) },
  },
}))

const row = {
  id: 'doc1',
  title: 'Board',
  category: 'eb',
  source_path: 'doc1/version2/board.pdf',
  updated_at: '2026-12-28T00:00:00Z',
  chunk_count: 3,
}
const expected = {
  id: row.id,
  title: row.title,
  category: 'EB',
  sourceFile: 'board.pdf',
  updatedAt: row.updated_at,
  status: 'indexed',
}
const file = new File(['content'], 'board.pdf', { type: 'application/pdf' })

function mockUpload() {
  const open = vi.fn()
  const send = vi.fn<(form: FormData) => void>()
  const setRequestHeader = vi.fn()
  vi.stubGlobal(
    'XMLHttpRequest',
    class {
      open = open
      setRequestHeader = setRequestHeader
      upload = {}
      status = 200
      responseText = JSON.stringify(row)
      onload?: () => void
      send(form: FormData) {
        send(form)
        this.onload?.()
      }
    },
  )
  return { open, send, setRequestHeader }
}

afterEach(() => vi.unstubAllGlobals())

describe('admin document HTTP client', () => {
  it('maps nested paths, timestamps, categories and chunk counts on list', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json([
            row,
            { ...row, id: 'doc2', category: 'projects', source_path: null, chunk_count: 0 },
          ]),
        ),
    )
    expect(await adminApi.listDocuments()).toEqual([
      expected,
      { ...expected, id: 'doc2', category: 'projects', sourceFile: '—', status: 'notIndexed' },
    ])
  })

  it('creates with POST and sends the lowercase EB category', async () => {
    const xhr = mockUpload()
    const progress = vi.fn()
    expect(await adminApi.uploadDocument(file, 'Board', 'EB', progress)).toEqual(expected)
    expect(xhr.open).toHaveBeenCalledWith('POST', expect.stringMatching(/\/api\/admin\/documents$/))
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('Authorization', 'Bearer test-token')
    const form = xhr.send.mock.calls[0][0]
    expect(form.get('category')).toBe('eb')
    expect(form.get('title')).toBe('Board')
    expect(form.get('file')).toBe(file)
    expect(progress).toHaveBeenCalledWith(100)
  })

  it('replaces a file with PUT without sending an empty metadata patch', async () => {
    const xhr = mockUpload()
    vi.stubGlobal('fetch', vi.fn())
    expect(await adminApi.updateDocument(row.id, {}, file)).toEqual(expected)
    expect(xhr.open).toHaveBeenCalledWith(
      'PUT',
      expect.stringMatching(/\/api\/admin\/documents\/doc1\/file$/),
    )
    expect(xhr.send.mock.calls[0][0].get('file')).toBe(file)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sends the metadata patch after replacement and uses its final response', async () => {
    const xhr = mockUpload()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...row, title: 'Updated' })))
    expect(
      await adminApi.updateDocument(row.id, { title: 'Updated', category: 'EB' }, file),
    ).toEqual({ ...expected, title: 'Updated' })
    expect(xhr.send).toHaveBeenCalledBefore(vi.mocked(fetch))
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/admin\/documents\/doc1$/),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ title: 'Updated', category: 'eb' }),
      }),
    )
  })

  it('maps the single document response when no changes are submitted', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(row)))
    expect(await adminApi.updateDocument(row.id, {})).toEqual(expected)
  })
})
