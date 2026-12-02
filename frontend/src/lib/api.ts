// Talks only to our FastAPI backend. The browser never calls OpenRouter or sees any secret key.
const API_URL = import.meta.env.VITE_API_URL ?? ''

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
}

export type ChatResponse = {
  answer: string
  citations: Citation[]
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
