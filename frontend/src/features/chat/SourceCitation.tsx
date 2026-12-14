import { BookOpen, ChevronDown, ExternalLink } from 'lucide-react'
import type { Citation } from '@/lib/api'

export function SourceCitation({ source, openLabel }: { source: Citation; openLabel?: string }) {
  const label = [source.title, source.section].filter(Boolean).join(' · ')
  if (source.url && /^https?:\/\//i.test(source.url)) {
    return (
      <a
        href={source.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand-steel/10 px-3 py-1 text-xs font-medium text-brand-steel underline-offset-4 hover:underline"
      >
        {label}
        <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only">{openLabel}</span>
      </a>
    )
  }

  if (!source.excerpt) {
    return <span className="rounded-full bg-muted px-3 py-2 text-xs">{label}</span>
  }

  const [question, ...lines] = source.excerpt.split('\n')
  return (
    <details className="group max-w-full rounded-xl border border-border bg-muted/60 text-xs">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 font-medium focus-visible:ring-2 focus-visible:ring-ring">
        <BookOpen className="size-4 shrink-0 text-brand-steel" aria-hidden="true" />
        <span className="min-w-0 flex-1 wrap-anywhere">
          {source.title}
          {source.section && <span className="block text-muted-foreground">{source.section}</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-1 border-t border-border px-3 py-3 text-sm leading-relaxed wrap-anywhere">
        <p className="font-semibold">{question}</p>
        <p className="whitespace-pre-wrap text-muted-foreground">{lines.join('\n')}</p>
      </div>
    </details>
  )
}
