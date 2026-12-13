import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export interface BarDatum {
  key: string
  label: string
  value: number
  /** Full, untruncated label used in the accessible summary. */
  fullLabel?: string
  highlight?: boolean
  href?: string
}

/**
 * Vertical bars. Plain divs: no chart library, no canvas, no layout thrash.
 * The whole chart is a single `img` role with a text summary, the bars
 * themselves are hidden from assistive tech.
 */
export function ColumnChart({
  data,
  summary,
  ariaLabel,
  className,
}: {
  data: BarDatum[]
  summary: string
  ariaLabel: string
  className?: string
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const showEvery = data.length > 16 ? 3 : data.length > 8 ? 2 : 1
  const mid = Math.floor(data.length / 2)
  const last = data.length - 1
  return (
    <figure className={cn('space-y-2', className)}>
      <div role="img" aria-label={ariaLabel} className="space-y-2">
        <div className="flex h-40 items-end gap-1" aria-hidden="true">
          {data.map((d) => (
            <div
              key={d.key}
              className="flex h-full min-w-0 flex-1 items-end"
              title={`${d.fullLabel ?? d.label}: ${d.value}`}
            >
              <div
                className={cn(
                  'w-full rounded-t transition-opacity hover:opacity-80',
                  d.highlight ? 'bg-brand-amber' : 'bg-brand-steel',
                )}
                style={{
                  height: `${Math.max((d.value / max) * 100, 3)}%`,
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {data.map((d, i) => {
            const showDesktop = i % showEvery === 0 || d.highlight
            const showMobile = i === 0 || i === mid || i === last
            return (
              <span
                key={d.key}
                className="min-w-0 flex-1 whitespace-nowrap text-center text-[10px] tabular-nums text-muted-foreground"
              >
                {showMobile && <span className="md:hidden">{d.label}</span>}
                {showDesktop && <span className="hidden md:inline">{d.label}</span>}
              </span>
            )
          })}
        </div>
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}

/** Horizontal bars for ranked categories. */
export function RankedBars({
  data,
  summary,
  ariaLabel,
}: {
  data: BarDatum[]
  summary: string
  ariaLabel: string
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <figure className="space-y-2">
      <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
        <legend className="sr-only">{ariaLabel}</legend>
        {data.map((d) =>
          d.href ? (
            <Link
              key={d.key}
              to={d.href}
              className="flex min-h-9 items-center gap-3 rounded-md px-1 transition-colors hover:bg-accent"
            >
              <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">
                {d.label}
              </span>
              <div className="h-6 flex-1 rounded bg-muted" aria-hidden="true">
                <div
                  className="h-6 rounded bg-brand-steel"
                  style={{ width: `${Math.max((d.value / max) * 100, 2)}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-xs font-medium tabular-nums">
                {d.value}
              </span>
            </Link>
          ) : (
            <div key={d.key} className="flex min-h-9 items-center gap-3 rounded-md px-1">
              <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">
                {d.label}
              </span>
              <div className="h-6 flex-1 rounded bg-muted" aria-hidden="true">
                <div
                  className="h-6 rounded bg-brand-steel"
                  style={{ width: `${Math.max((d.value / max) * 100, 2)}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-xs font-medium tabular-nums">
                {d.value}
              </span>
            </div>
          ),
        )}
      </fieldset>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}
