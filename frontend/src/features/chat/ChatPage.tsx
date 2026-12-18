import { Flag, SendHorizontal, Shield, ThumbsDown, ThumbsUp } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { LanguageSwitch } from '@/components/admin/LanguageSwitch'
import { ThemeToggle } from '@/components/admin/ThemeToggle'
import { BrandMark } from '@/components/BrandMark'
import { SiteBackground } from '@/components/SiteBackground'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import { ChatLimitError, type ChatMessage, localFAQ, sendFeedback, sendQuestion } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Citations } from './Citations'
import { FlagDialog, type FlagReason } from './FlagDialog'
import { SuggestedQuestions } from './SuggestedQuestions'

// Conversation is kept in component state only (current browser session), never saved on the server.
export function ChatPage() {
  const { t } = useT()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [rated, setRated] = useState<Record<number, 'up' | 'down' | 'flag'>>({})
  const [flagTarget, setFlagTarget] = useState<{ index: number; msg: ChatMessage } | null>(null)
  const [scrolled, setScrolled] = useState(false)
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
          suggestions: res.suggestions,
          question: trimmed,
        },
      ])
    } catch (error) {
      const content =
        error instanceof ChatLimitError
          ? t('chatRateLimit', { seconds: error.seconds })
          : t('chatError')
      setMessages((m) => [...m, { role: 'assistant', content }])
    } finally {
      setLoading(false)
    }
  }

  async function rate(
    index: number,
    msg: ChatMessage,
    kind: 'up' | 'down' | 'flag',
    comment?: string,
  ): Promise<boolean> {
    if (rated[index]) return false
    setRated((prev) => ({ ...prev, [index]: kind }))
    try {
      await sendFeedback({
        question: msg.question ?? '',
        answer: msg.content,
        helpful: kind === 'up' ? true : kind === 'down' ? false : null,
        flagged: kind === 'flag',
        comment: comment ?? null,
      })
      toast.success(kind === 'flag' ? t('feedbackFlagged') : t('feedbackThanks'))
      return true
    } catch {
      setRated((prev) => {
        const next = { ...prev }
        delete next[index]
        return next
      })
      toast.error(t('feedbackError'))
      return false
    }
  }

  async function submitFlag(reason: FlagReason, comment: string): Promise<boolean> {
    if (!flagTarget) return false
    const label =
      reason === 'wrong'
        ? t('flagReasonWrong')
        : reason === 'outdated'
          ? t('flagReasonOutdated')
          : t('flagReasonOther')
    const details = comment.trim()
    // The API has one comment field, so the chosen reason is kept as its prefix.
    const report = (details ? `${label}: ${details}` : label).slice(0, 1000)
    return rate(flagTarget.index, flagTarget.msg, 'flag', report)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }

  const canSend = input.trim().length > 0 && !loading

  return (
    <div className="flex h-dvh flex-col">
      <SiteBackground />
      <header
        className={cn(
          'z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-all duration-300 sm:px-6',
          scrolled ? 'bg-background/85 shadow-sm backdrop-blur-md' : 'bg-transparent',
        )}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label={t('refreshPage')}
            className="shrink-0 cursor-pointer rounded-xl transition-opacity hover:opacity-80"
          >
            <BrandMark className="size-10" />
          </button>
          <div>
            <h1 className="text-xl font-semibold">{t('appName')}</h1>
            <p className="text-sm text-muted-foreground">{t('chatSubtitle')}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle />
          {localFAQ ? (
            <span className="rounded-lg bg-muted px-3 py-2 text-xs font-medium">
              {t('offlineDemo')}
            </span>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="h-11 border-brand-navy/30 text-brand-navy hover:bg-brand-navy hover:text-brand-white dark:border-white/40 dark:text-white dark:hover:bg-white dark:hover:text-brand-navy"
              asChild
            >
              <Link to="/admin/documents">
                <Shield className="size-4" aria-hidden="true" />
                {t('admin')}
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div aria-hidden="true" className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <div className="h-px flex-1 bg-linear-to-r from-transparent via-brand-light-blue/40 to-brand-light-yellow/40" />
        <div className="size-1.5 rotate-45 rounded-[1px] bg-brand-light-blue" />
        <div className="h-px flex-1 bg-linear-to-l from-transparent via-brand-light-blue/40 to-brand-light-yellow/40" />
      </div>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 overflow-hidden p-4 sm:p-6 xl:max-w-6xl">
        <section
          className={cn(
            'flex-1 space-y-4 overflow-y-auto pr-1',
            messages.length === 0 && 'flex flex-col items-center justify-center',
          )}
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
          aria-live="polite"
        >
          {messages.length === 0 && (
            <div className="mx-auto w-full max-w-md rounded-3xl border border-border/50 bg-linear-to-br from-brand-light-blue/15 via-background/60 to-brand-light-yellow/10 p-6 text-center shadow-2xl backdrop-blur-xl sm:max-w-lg">
              <BrandMark className="mx-auto size-20" />
              <h2 className="mt-3 text-lg font-semibold text-foreground">
                {t('chatWelcomeTitle')}
              </h2>
              <div
                aria-hidden="true"
                className="mx-auto mt-2 h-1 w-16 rounded-full bg-linear-to-r from-brand-light-blue to-brand-light-yellow"
              />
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
              <p className="whitespace-pre-wrap leading-relaxed wrap-anywhere">{m.content}</p>

              {m.role === 'assistant' && <Citations citations={m.citations} />}

              {m.suggestions && i === messages.length - 1 && (
                <div className="flex flex-col items-start gap-2 pt-1">
                  {m.suggestions.map((suggestion) => (
                    <Button
                      key={suggestion}
                      variant="outline"
                      className="h-auto min-h-10 max-w-full whitespace-normal text-left"
                      disabled={loading}
                      onClick={() => void ask(suggestion)}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              )}
              {!localFAQ && m.role === 'assistant' && m.question && (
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
                    onClick={() => setFlagTarget({ index: i, msg: m })}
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
              <span
                className="size-2.5 animate-pulse rounded-full bg-brand-steel"
                aria-hidden="true"
              />
              {t('thinking')}
            </p>
          )}

          <div ref={bottomRef} />
        </section>

        <form onSubmit={onSubmit} className="flex gap-2">
          <Input
            maxLength={1000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('questionPlaceholder')}
            aria-label={t('questionPlaceholder')}
            className="h-11"
          />
          <Button
            type="submit"
            size="icon"
            className="size-11 bg-brand-navy text-brand-white hover:bg-brand-navy/90 dark:bg-white dark:text-brand-navy dark:hover:bg-white/90"
            disabled={!canSend}
            aria-label={t('send')}
          >
            <SendHorizontal />
          </Button>
        </form>

        {flagTarget && (
          <FlagDialog
            open
            onOpenChange={(next) => {
              if (!next) setFlagTarget(null)
            }}
            onSubmit={submitFlag}
          />
        )}
      </main>
    </div>
  )
}
