import { ExternalLink } from 'lucide-react'

import { useT } from '@/i18n'
import type { Citation } from '@/lib/api'

export function Citations({ citations }: { citations?: Citation[] }) {
  const { t } = useT()

  if (!citations || citations.length === 0) return null

  return (
    <div className="space-y-1.5 border-t border-border pt-2">
      <p className="text-xs font-medium text-muted-foreground">{t('sources')}</p>
      <ul className="flex flex-wrap gap-2">
        {citations.map((citation) => {
          const label = citation.section
            ? `${citation.title} · ${citation.section}`
            : citation.title

          return (
            <li key={`${citation.document_id}-${citation.section ?? ''}`}>
              {citation.url ? (
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-brand-steel/10 px-3 py-1 text-xs font-medium text-brand-steel underline-offset-4 hover:underline"
                >
                  <span>{label}</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                  <span className="sr-only">{t('openSource')}</span>
                </a>
              ) : (
                <span className="inline-flex min-h-8 items-center rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                  {label}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
