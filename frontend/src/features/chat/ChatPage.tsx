import { Flag, SendHorizontal, Shield, ThumbsDown, ThumbsUp } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { LanguageSwitch } from '@/components/admin/LanguageSwitch'
import { ThemeToggle } from '@/components/admin/ThemeToggle'
import { BrandMark } from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import { type ChatMessage, sendFeedback, sendQuestion } from '@/lib/api'
import { Citations } from './Citations'
import { SuggestedQuestions } from './SuggestedQuestions'

// Conversation is kept in component state only (current browser session), never saved on the server.
export function ChatPage() {
  const { t } = useT()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [rated, setRated] = useState<Record<number, 'up' | 'down' | 'flag'>>({})
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // Scroll to the newest message whenever the conversation changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: trigger on message/loading changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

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
      setMessages((m) => [...m, { role: 'assistant', content: t('chatError') }])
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
      toast.success(kind === 'flag' ? t('feedbackFlagged') : t('feedbackThanks'))
    } catch {
      setRated((prev) => {
        const next = { ...prev }
        delete next[index]
        return next
      })
      toast.error(t('feedbackError'))
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }

  const canSend = input.trim().length > 0 && !loading

  return (
    <main className="mx-auto flex h-dvh max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label={t('refreshPage')}
            className="shrink-0 rounded-xl transition-opacity hover:opacity-80"
          >
            <BrandMark className="size-10" />
          </button>
          <div>
            <h1 className="text-xl font-semibold">{t('appName')}</h1>
            <p className="text-sm text-muted-foreground">{t('chatSubtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle />
          <Button variant="outline" size="sm" className="h-11" asChild>
            <Link to="/admin/documents">
              <Shield className="size-4" aria-hidden="true" />
              {t('admin')}
            </Link>
          </Button>
        </div>
      </header>

      <section className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 text-center">
            <BrandMark className="mx-auto size-12" />
            <h2 className="mt-3 text-lg font-semibold">{t('chatWelcomeTitle')}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('chatWelcomeBody')}</p>
            <div className="mt-5">
              <SuggestedQuestions onPick={(q) => void ask(q)} />
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: messages are append-only
            key={i}
            className={
              m.role === 'user'
                ? 'ml-auto w-fit max-w-[85%] rounded-xl bg-nct-navy px-4 py-2.5 text-brand-white'
                : 'w-fit max-w-[85%] space-y-2 rounded-xl border border-border bg-card px-4 py-3'
            }
          >
            <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>

            {m.role === 'assistant' && <Citations citations={m.citations} />}

            {m.role === 'assistant' && m.question && (
              <div className="flex items-center gap-1 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(rated[i])}
                  aria-label={t('helpful')}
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
                  aria-label={t('notHelpful')}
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
                  aria-label={t('flagAnswer')}
                  onClick={() => void rate(i, m, 'flag')}
                  className={rated[i] === 'flag' ? 'text-destructive' : 'text-muted-foreground'}
                >
                  <Flag className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <span className="size-2.5 animate-pulse rounded-full bg-brand-steel" aria-hidden="true" />
            {t('thinking')}
          </p>
        )}

        <div ref={bottomRef} />
      </section>

      <form onSubmit={onSubmit} className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('questionPlaceholder')}
          aria-label={t('questionPlaceholder')}
          className="h-11"
        />
        <Button
          type="submit"
          size="icon"
          className="size-11"
          disabled={!canSend}
          aria-label={t('send')}
        >
          <SendHorizontal />
        </Button>
      </form>
    </main>
  )
}
