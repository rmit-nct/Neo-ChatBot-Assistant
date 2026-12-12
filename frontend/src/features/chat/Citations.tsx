import { useT } from '@/i18n'
import type { Citation } from '@/lib/api'
import { SourceCitation } from './SourceCitation'

export function Citations({ citations }: { citations?: Citation[] }) {
  const { t } = useT()

  if (!citations || citations.length === 0) return null

  return (
    <div className="space-y-1.5 border-t border-border pt-2">
      <p className="text-xs font-medium text-muted-foreground">{t('sources')}</p>
      <ul className="flex flex-wrap gap-2">
        {citations.map((citation) => (
          <li className="max-w-full" key={`${citation.document_id}-${citation.section ?? ''}`}>
            <SourceCitation source={citation} openLabel={t('openSource')} />
          </li>
        ))}
      </ul>
    </div>
  )
}
