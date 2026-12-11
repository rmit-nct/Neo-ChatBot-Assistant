import { ExternalLink, Flag, SendHorizontal, Shield, ThumbsDown, ThumbsUp } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { ThemeToggle } from '@/components/admin/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type ChatMessage, sendFeedback, sendQuestion } from '@/lib/api'
import { SuggestedQuestions } from './SuggestedQuestions'

// Conversation is kept in component state only (current browser session), never saved on the server.
export function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [rated, setRated] = useState<Record<number, 'up' | 'down' | 'flag'>>({})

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
        {
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          question: trimmed,
        },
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

  async function rate(index: number, msg: ChatMessage, kind: 'up' | 'down' | 'flag') {
    if (rated[index]) return
    setRated((prev) => ({ ...prev, [index]: kind }))
    try {
      await sendFeedback({
        question: msg.question ?? '',
        answer: msg.content,
        helpful: kind === 'up' ? true : kind === 'down' ? false : null,
        flagged: kind === 'flag',
      })
      toast.success(kind === 'flag' ? 'Flagged for admin review.' : 'Thanks for your feedback!')
    } catch {
      setRated((prev) => {
        const next = { ...prev }
        delete next[index]
        return next
      })
      toast.error('Could not send feedback.')
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }

  return (
    <main className="mx-auto flex h-dvh max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-nct-navy text-xl font-bold text-nct-amber"
          >
            N
          </span>
          <div>
            <h1 className="text-xl font-semibold">NEO Chat-Bot Assistant</h1>
            <p className="text-sm text-muted-foreground">Ask anything about the NCT club.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="outline" size="sm" className="h-11" asChild>
            <Link to="/admin/documents">
              <Shield className="size-4" aria-hidden="true" />
              Admin
            </Link>
          </Button>
        </div>
      </header>

      <section className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {messages.length === 0 && <SuggestedQuestions onPick={(q) => void ask(q)} />}
        {messages.map((m, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: messages are append-only
            key={i}
            className={
              m.role === 'user'
                ? 'ml-auto w-fit max-w-[85%] rounded-xl bg-nct-navy px-4 py-2.5 text-white'
                : 'w-fit max-w-[85%] space-y-2 rounded-xl border border-border bg-card px-4 py-3'
            }
          >
            <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
            {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {m.citations.map((c) =>
                  c.url ? (
                    <a
                      key={`${c.document_id}-${c.section ?? ''}`}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand-steel/10 px-3 py-1 text-xs font-medium text-brand-steel underline-offset-4 hover:underline"
                    >
                      <span>
                        {c.title}
                        {c.section ? ` · ${c.section}` : ''}
                      </span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span
                      key={`${c.document_id}-${c.section ?? ''}`}
                      className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                    >
                      {c.title}
                      {c.section ? ` · ${c.section}` : ''}
                    </span>
                  ),
                )}
              </div>
            )}
            {m.role === 'assistant' && m.question && (
              <div className="flex items-center gap-1 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(rated[i])}
                  aria-label="Helpful"
                  onClick={() => void rate(i, m, 'up')}
                  className={rated[i] === 'up' ? 'text-success' : 'text-muted-foreground'}
                >
                  <ThumbsUp className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(rated[i])}
                  aria-label="Not helpful"
                  onClick={() => void rate(i, m, 'down')}
                  className={rated[i] === 'down' ? 'text-warning' : 'text-muted-foreground'}
                >
                  <ThumbsDown className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(rated[i])}
                  aria-label="Flag answer"
                  onClick={() => void rate(i, m, 'flag')}
                  className={rated[i] === 'flag' ? 'text-destructive' : 'text-muted-foreground'}
                >
                  <Flag className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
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
          className="h-11"
        />
        <Button type="submit" size="icon" className="size-11" disabled={loading} aria-label="Send">
          <SendHorizontal />
        </Button>
      </form>
    </main>
  )
}
