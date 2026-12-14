// Talks only to our FastAPI backend. The browser never calls OpenRouter or sees any secret key.
export const localFAQ =
  document.querySelector('meta[name="neo-mode"]')?.getAttribute('content') === 'local-faq'
const API_URL = localFAQ ? '' : (import.meta.env.VITE_API_URL ?? '')

export { adminApi as api } from './admin-api'

export type Citation = {
  document_id: string
  title: string
  section?: string | null
  url?: string | null
  excerpt?: string | null
}

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  citations?: Citation[]
  question?: string
  suggestions?: string[]
}

export type ChatResponse = {
  answer: string
  citations: Citation[]
  suggestions?: string[]
}

export type FeedbackPayload = {
  question: string
  answer: string
  helpful?: boolean | null
  flagged?: boolean
  comment?: string | null
}

export async function sendQuestion(
  question: string,
  history: ChatMessage[] = [],
): Promise<ChatResponse> {
  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      history: history
        .slice(-4)
        .map(({ role, content }) => ({ role, content: content.slice(0, 500) })),
    }),
  })
  if (res.status === 429) throw new ChatLimitError(Number(res.headers.get('Retry-After')) || 60)
  if (!res.ok) throw new Error(`Chat request failed: ${res.status}`)
  return res.json()
}

export class ChatLimitError extends Error {
  readonly seconds: number

  constructor(seconds: number) {
    super(`You’ve reached the question limit. Try again in ${seconds} seconds.`)
    this.seconds = seconds
  }
}

export async function sendFeedback(payload: FeedbackPayload): Promise<void> {
  const res = await fetch(`${API_URL}/api/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`Feedback request failed: ${res.status}`)
}
