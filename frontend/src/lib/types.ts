export type DocCategory =
  | 'about'
  | 'history'
  | 'EB'
  | 'departments'
  | 'projects'
  | 'events'
  | 'joining'

export const CATEGORIES: DocCategory[] = [
  'about',
  'history',
  'EB',
  'departments',
  'projects',
  'events',
  'joining',
]

export type DocStatus = 'indexed' | 'indexing' | 'notIndexed'

export interface Document {
  id: string
  title: string
  category: DocCategory
  sourceFile: string
  /** ISO date string */
  updatedAt: string
  status: DocStatus
}

export interface EbMember {
  id: string
  fullName: string
  role: string
  department: string
}

export interface EbTerm {
  term: string
  effectiveFrom: string
  members: EbMember[]
}

export type FlagStatus = 'open' | 'resolved'

export interface Flag {
  id: string
  question: string
  answer: string
  comment?: string | null
  documentId: string
  documentTitle: string
  section: string
  flagCount: number
  status: FlagStatus
  /** ISO date string */
  flaggedAt: string
}

export interface TopicCount {
  category: DocCategory
  count: number
}

export interface DayCount {
  /** ISO date string */
  date: string
  count: number
}

export interface TopFlagged {
  flagId: string
  question: string
  documentTitle: string
  flagCount: number
}

export interface Stats {
  perDay: DayCount[]
  topics: TopicCount[]
  topFlagged: TopFlagged[]
}

export interface RateLimit {
  questions: number
  perMinutes: number
}

/** Upload progress, 0-100. Only the mock/hand-written transports report it. */
export type UploadProgress = (percent: number) => void

export interface AdminApi {
  listDocuments(): Promise<Document[]>
  uploadDocument(
    file: File,
    title: string,
    category: DocCategory,
    onProgress?: UploadProgress,
  ): Promise<Document>
  updateDocument(
    id: string,
    patch: Partial<Pick<Document, 'title' | 'category'>>,
    file?: File,
    onProgress?: UploadProgress,
  ): Promise<Document>
  deleteDocument(id: string): Promise<void>
  getEbTerm(): Promise<EbTerm>
  saveEbTerm(term: EbTerm): Promise<EbTerm>
  listFlags(): Promise<Flag[]>
  resolveFlag(id: string): Promise<Flag>
  getStats(range: number): Promise<Stats>
  getRateLimit(): Promise<RateLimit>
  saveRateLimit(limit: RateLimit): Promise<RateLimit>
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status = 500) {
    super(message)
    this.status = status
  }
}
