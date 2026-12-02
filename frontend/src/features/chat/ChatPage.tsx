import { SendHorizontal } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type ChatMessage, sendQuestion } from '@/lib/api'
import { SuggestedQuestions } from './SuggestedQuestions'

// Conversation is kept in component state only (current browser session), never saved on the server.
export function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  async function ask(question: string) {
    const trimmed = question.trim()
    if (!trimmed || loading) return
    const history = messages
    setMessages([...history, { role: 'user', content: trimmed }])
    setInput('')
    setLoading(true)
    try {
      const res = await sendQuestion(trimmed, history)
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: res.answer, citations: res.citations },
      ])
    } catch {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: 'Something went wrong. Please try again.' },
      ])
    } finally {
      setLoading(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }

  return (
    <main className="mx-auto flex h-dvh max-w-2xl flex-col gap-4 p-4">
      <header>
        <h1 className="text-xl font-semibold">NEO Chat-Bot Assistant</h1>
        <p className="text-sm text-muted-foreground">Ask anything about the NCT club.</p>
      </header>

      <section className="flex-1 space-y-3 overflow-y-auto" aria-live="polite">
        {messages.length === 0 && <SuggestedQuestions onPick={(q) => void ask(q)} />}
        {messages.map((m, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: messages are append-only
            key={i}
            className={
              m.role === 'user'
                ? 'ml-auto w-fit max-w-[80%] rounded-lg bg-primary px-3 py-2 text-primary-foreground'
                : 'w-fit max-w-[80%] rounded-lg bg-muted px-3 py-2'
            }
          >
            <p className="whitespace-pre-wrap">{m.content}</p>
            {/* TODO(Frontend Chat): render citations as links, helpful/not helpful, flag */}
          </div>
        ))}
        {loading && <p className="text-sm text-muted-foreground">Thinking…</p>}
      </section>

      <form onSubmit={onSubmit} className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question…"
          aria-label="Question"
        />
        <Button type="submit" size="icon" disabled={loading} aria-label="Send">
          <SendHorizontal />
        </Button>
      </form>
    </main>
  )
}
