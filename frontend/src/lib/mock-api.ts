import { localDay } from './admin-dates'
import type { AdminApi, DocCategory, Document, EbTerm, Flag, RateLimit } from './types'
import { ApiError } from './types'

/** Simulated latency, in ms. Tests set it to 0. */
let latency = 350
export function setMockLatency(ms: number) {
  latency = ms
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

function isoDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return localDay(d)
}

function makeDocuments(): Document[] {
  return [
    {
      id: 'd1',
      title: 'NCT club overview',
      category: 'about',
      sourceFile: 'about.pdf',
      updatedAt: isoDaysAgo(30),
      status: 'indexed',
    },
    {
      id: 'd2',
      title: 'Club history 2019–2026',
      category: 'history',
      sourceFile: 'history.docx',
      updatedAt: isoDaysAgo(21),
      status: 'indexed',
    },
    {
      id: 'd3',
      title: 'Executive Board 2026–2027',
      category: 'EB',
      sourceFile: 'eb.md',
      updatedAt: isoDaysAgo(0),
      status: 'indexing',
    },
    {
      id: 'd4',
      title: 'Department handbook',
      category: 'departments',
      sourceFile: 'departments.pdf',
      updatedAt: isoDaysAgo(14),
      status: 'indexed',
    },
    {
      id: 'd5',
      title: 'Project archive 2026',
      category: 'projects',
      sourceFile: 'projects.pdf',
      updatedAt: isoDaysAgo(7),
      status: 'indexed',
    },
    {
      id: 'd6',
      title: 'Events and recruitment guide',
      category: 'events',
      sourceFile: 'events.docx',
      updatedAt: isoDaysAgo(3),
      status: 'indexed',
    },
  ]
}

function makeEbTerm(): EbTerm {
  // The club FAQ names the president. Department assignments and other members are examples.
  return {
    term: '2026-2027',
    effectiveFrom: isoDaysAgo(90),
    members: [
      { id: 'm1', fullName: 'Lam Vi Tin', role: 'President', department: 'Executive Board' },
      {
        id: 'm2',
        fullName: 'Huynh Tran Mai Kim',
        role: 'Liaison Vice President - Head of Human Resources',
        department: 'Human Resources',
      },
      {
        id: 'm3',
        fullName: 'Dao Tien Dung',
        role: 'Technical Vice President - Head of Technology',
        department: 'Technology (Software & Hardware)',
      },
      {
        id: 'm4',
        fullName: 'Truong Tan Quang',
        role: 'Chief Financial Officer',
        department: 'Financial',
      },
      { id: 'm5', fullName: 'Cao Phuong Linh', role: 'Head of Marcom', department: 'Marketing' },
      {
        id: 'm6',
        fullName: 'Tran Duy Khanh',
        role: 'Learning and Development Manager',
        department: 'Human Resources',
      },
      {
        id: 'm7',
        fullName: 'Huynh Tan Phuc',
        role: 'Technology Manager',
        department: 'Technology (Software)',
      },
      {
        id: 'm8',
        fullName: 'Pham Minh Dat',
        role: 'Technology Manager',
        department: 'Technology (Software)',
      },
    ],
  }
}

function makeFlags(): Flag[] {
  return [
    {
      id: 'f1',
      question: 'Who is the current president of NCT?',
      answer:
        'The current president is Mai Anh Nguyen. She has led the club since the 2026–2027 term.',
      documentId: 'd3',
      documentTitle: 'Executive Board 2026–2027',
      section: 'President',
      flagCount: 7,
      status: 'open',
      flaggedAt: isoDaysAgo(1),
    },
    {
      id: 'f2',
      question: 'When did NCT start?',
      answer:
        'NCT was founded in 2019 and has run club projects and bonding events every year since.',
      documentId: 'd2',
      documentTitle: 'Club history 2019–2026',
      section: '2019',
      flagCount: 5,
      status: 'open',
      flaggedAt: isoDaysAgo(2),
    },
    {
      id: 'f3',
      question: 'What projects has NCT run?',
      answer: 'Recent projects include Tết Camp, the Design Jam and the annual club zine.',
      documentId: 'd5',
      documentTitle: 'Project archive 2026',
      section: 'Timeline',
      flagCount: 3,
      status: 'open',
      flaggedAt: isoDaysAgo(4),
    },
    {
      id: 'f4',
      question: 'Which department handles technology?',
      answer:
        'The Technology department builds NCT Hub, internal tools and the club data workflow.',
      documentId: 'd4',
      documentTitle: 'Department handbook',
      section: 'Tech',
      flagCount: 2,
      status: 'resolved',
      flaggedAt: isoDaysAgo(6),
    },
    {
      id: 'f5',
      question: 'How do I join NCT?',
      answer:
        'Applications open in August. The recruitment guide lists the timeline, departments and interview steps.',
      documentId: 'd6',
      documentTitle: 'Events and recruitment guide',
      section: 'How to join',
      flagCount: 1,
      status: 'resolved',
      flaggedAt: isoDaysAgo(9),
    },
  ]
}

function makePerDay(range: number) {
  const base = [12, 18, 9, 24, 30, 15, 21, 27, 11, 19, 25, 8, 16, 22]
  return Array.from({ length: range }, (_, i) => ({
    date: isoDaysAgo(range - 1 - i),
    count: base[(range - 1 - i) % base.length],
  }))
}

const seedTopics = [
  { category: 'about' as DocCategory, count: 40 },
  { category: 'events' as DocCategory, count: 34 },
  { category: 'joining' as DocCategory, count: 28 },
  { category: 'projects' as DocCategory, count: 22 },
  { category: 'EB' as DocCategory, count: 15 },
  { category: 'departments' as DocCategory, count: 11 },
  { category: 'history' as DocCategory, count: 7 },
]

let documents: Document[] = makeDocuments()
let ebTerm: EbTerm = makeEbTerm()
let flags: Flag[] = makeFlags()
let rateLimitState: RateLimit = { questions: 20, perMinutes: 10 }

/** Restore the seed data (also used by tests). */
export function resetMockData() {
  documents = makeDocuments()
  ebTerm = makeEbTerm()
  flags = makeFlags()
  rateLimitState = { questions: 20, perMinutes: 10 }
}

/** Indexing -> Indexed transition, so the chip is not stuck forever. */
function scheduleIndexed(id: string) {
  setTimeout(
    () => {
      documents = documents.map((d) => (d.id === id ? { ...d, status: 'indexed' } : d))
    },
    Math.max(latency * 4, 2000),
  )
}

/** Simulate upload progress before resolving. */
async function simulateProgress(onProgress?: (percent: number) => void): Promise<void> {
  if (!onProgress) {
    await delay(latency)
    return
  }
  for (const percent of [15, 40, 70, 100]) {
    await delay(Math.max(latency / 4, 1))
    onProgress(percent)
  }
}

export const mockApi: AdminApi = {
  async listDocuments() {
    await delay(latency)
    return documents.map((d) => ({ ...d }))
  },
  async uploadDocument(file, title, category, onProgress) {
    await simulateProgress(onProgress)
    const doc: Document = {
      id: `d${Date.now()}`,
      title,
      category,
      sourceFile: file.name,
      updatedAt: localDay(),
      status: 'indexing',
    }
    documents = [doc, ...documents]
    scheduleIndexed(doc.id)
    return { ...doc }
  },
  async updateDocument(id, patch, file, onProgress) {
    if (file) await simulateProgress(onProgress)
    else await delay(latency)
    const doc = documents.find((d) => d.id === id)
    if (!doc) throw new ApiError('Not found', 404)
    const updated: Document = {
      ...doc,
      title: patch.title ?? doc.title,
      category: patch.category ?? doc.category,
      sourceFile: file ? file.name : doc.sourceFile,
      updatedAt: localDay(),
      status: file ? 'indexing' : doc.status,
    }
    documents = documents.map((d) => (d.id === id ? updated : d))
    if (file) scheduleIndexed(id)
    return { ...updated }
  },
  async deleteDocument(id) {
    await delay(latency)
    if (!documents.some((d) => d.id === id)) {
      throw new ApiError('Not found', 404)
    }
    documents = documents.filter((d) => d.id !== id)
  },
  async getEbTerm() {
    await delay(latency)
    return structuredClone(ebTerm)
  },
  async saveEbTerm(term) {
    await delay(latency)
    ebTerm = structuredClone(term)
    return structuredClone(ebTerm)
  },
  async listFlags() {
    await delay(latency)
    return flags.map((f) => ({ ...f }))
  },
  async resolveFlag(id) {
    await delay(latency)
    const flag = flags.find((f) => f.id === id)
    if (!flag) throw new ApiError('Not found', 404)
    flag.status = 'resolved'
    return { ...flag }
  },
  async getStats(range) {
    await delay(latency)
    return {
      perDay: makePerDay(range),
      topics: seedTopics.map((t) => ({ ...t })),
      topFlagged: flags
        .filter((f) => f.status === 'open')
        .sort((a, b) => b.flagCount - a.flagCount)
        .slice(0, 3)
        .map((f) => ({
          flagId: f.id,
          question: f.question,
          documentTitle: f.documentTitle,
          flagCount: f.flagCount,
        })),
    }
  },
  async getRateLimit() {
    await delay(latency)
    return { ...rateLimitState }
  },
  async saveRateLimit(limit) {
    await delay(latency)
    rateLimitState = { ...limit }
    return { ...rateLimitState }
  },
}
