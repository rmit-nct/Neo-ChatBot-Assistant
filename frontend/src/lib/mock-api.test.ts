import { beforeEach, describe, expect, it } from 'vitest'
import { mockApi, resetMockData, setMockLatency } from './mock-api'

describe('mock api contract', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('returns the documented seed data', async () => {
    const docs = await mockApi.listDocuments()
    expect(docs).toHaveLength(6)
    expect(docs.filter((d) => d.status === 'indexing')).toHaveLength(1)

    const eb = await mockApi.getEbTerm()
    expect(eb.members).toHaveLength(5)

    const flags = await mockApi.listFlags()
    expect(flags).toHaveLength(5)
    expect(flags.filter((f) => f.status === 'open')).toHaveLength(3)

    const stats = await mockApi.getStats(14)
    expect(stats.perDay).toHaveLength(14)
    expect(stats.topics).toHaveLength(7)
    expect(stats.topFlagged).toHaveLength(3)

    expect(await mockApi.getRateLimit()).toEqual({
      questions: 20,
      perMinutes: 10,
    })
  })

  it('resolves a flag and reflects it in the stats', async () => {
    const resolved = await mockApi.resolveFlag('f1')
    expect(resolved.status).toBe('resolved')
    const stats = await mockApi.getStats(7)
    expect(stats.topFlagged.map((f) => f.flagId)).not.toContain('f1')
  })

  it('uploads a document as indexing and reports progress', async () => {
    const percents: number[] = []
    const file = new File(['# hi'], 'notes.md', { type: 'text/markdown' })
    const doc = await mockApi.uploadDocument(file, '[Document title] Notes', 'projects', (p) =>
      percents.push(p),
    )
    expect(doc.status).toBe('indexing')
    expect(doc.sourceFile).toBe('notes.md')
    expect(percents.at(-1)).toBe(100)
    expect((await mockApi.listDocuments())[0].id).toBe(doc.id)
  })

  it('throws 404 when deleting an unknown document', async () => {
    await expect(mockApi.deleteDocument('nope')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('treats undefined document fields as omitted for metadata-only edits', async () => {
    const renamed = await mockApi.updateDocument('d2', { title: 'Timeline', category: undefined })
    expect(renamed).toMatchObject({ title: 'Timeline', category: 'history' })
    const moved = await mockApi.updateDocument('d2', { category: 'projects', title: undefined })
    expect(moved).toMatchObject({
      title: 'Timeline',
      category: 'projects',
      sourceFile: 'history.docx',
    })
  })
})
