import type { Lang } from '@/i18n'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

const OPTIONS: { value: Lang; short: string; full: string }[] = [
  { value: 'en', short: 'EN', full: 'English' },
  { value: 'vi', short: 'VI', full: 'Tiếng Việt' },
]

export function LanguageSwitch({ className }: { className?: string }) {
  const { lang, setLang, t } = useT()

  return (
    <fieldset
      aria-label={t('language')}
      className={cn(
        'inline-flex h-11 w-fit items-center rounded-lg border border-border bg-card p-0',
        className,
      )}
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={lang === option.value}
          onClick={() => setLang(option.value)}
          className={cn(
            'group relative flex h-full min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium',
            lang === option.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.short}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-full left-1/2 z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            {option.full}
          </span>
        </button>
      ))}
    </fieldset>
  )
}
