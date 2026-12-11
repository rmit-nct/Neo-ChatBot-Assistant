// Talks only to our FastAPI backend. The browser never calls OpenRouter or sees any secret key.
const API_URL = import.meta.env.VITE_API_URL ?? ''

export { adminApi as api } from './admin-api'

export type Citation = {
  document_id: string
  title: string
  section?: string | null
  url?: string | null
}

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  citations?: Citation[]
  question?: string
}

export type ChatResponse = {
  answer: string
  citations: Citation[]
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
      history: history.map(({ role, content }) => ({ role, content })),
    }),
  })
  if (!res.ok) throw new Error(`Chat request failed: ${res.status}`)
  return res.json()
}

export async function sendFeedback(payload: FeedbackPayload): Promise<void> {
  const res = await fetch(`${API_URL}/api/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`Feedback request failed: ${res.status}`)
}
