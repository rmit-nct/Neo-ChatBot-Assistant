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
  const peak = Math.max(...data.map((d) => d.value), 1)
  // Align the midpoint with a whole question, even for odd peaks.
  const max = peak === 1 ? 1 : Math.ceil(peak / 2) * 2
  const ticks = max === 1 ? [1, 0] : [max, max / 2, 0]
  const showEvery = data.length > 16 ? 4 : data.length > 8 ? 2 : 1
  const mid = Math.floor(data.length / 2)
  const last = data.length - 1
  return (
    <figure className={cn('space-y-2', className)}>
      <div role="img" aria-label={ariaLabel}>
        <div className="flex gap-2">
          <div
            aria-hidden="true"
            className="flex h-44 sm:h-56 w-7 shrink-0 flex-col justify-between text-right text-[11px] tabular-nums text-muted-foreground"
          >
            {ticks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative" aria-hidden="true">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {ticks.map((tick) => (
                  <div key={tick} className="border-t border-dashed border-border" />
                ))}
              </div>
              <div className="relative flex h-44 sm:h-56 items-end gap-1 sm:gap-2">
                {data.map((d) => (
                  <div
                    key={d.key}
                    className="group relative flex h-full min-w-0 flex-1 items-end"
                    title={`${d.fullLabel ?? d.label}: ${d.value}`}
                  >
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-medium text-background opacity-0 shadow-sm transition-opacity group-hover:opacity-100 sm:block">
                      {d.label} · {d.value}
                    </div>
                    <div
                      className={cn(
                        'w-full rounded-t transition-opacity hover:opacity-80',
                        d.highlight ? 'bg-brand-amber' : 'bg-brand-steel',
                      )}
                      style={{
                        height: `${d.value === 0 ? 0 : Math.max((d.value / max) * 100, 3)}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {data.map((d, i) => {
                const showDesktop = i === last || (i % showEvery === 0 && last - i >= showEvery)
                const showMobile = i === 0 || i === mid || i === last
                return (
                  <span
                    key={d.key}
                    className="flex min-w-0 flex-1 justify-center whitespace-nowrap text-[11px] tabular-nums text-muted-foreground first:justify-start last:justify-end"
                  >
                    {showMobile && <span className="md:hidden">{d.label}</span>}
                    {showDesktop && <span className="hidden md:inline">{d.label}</span>}
                  </span>
                )
              })}
            </div>
          </div>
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
      <fieldset className="m-0 min-w-0 space-y-0 border-0 p-0">
        <legend className="sr-only">{ariaLabel}</legend>
        {data.map((d) =>
          d.href ? (
            <Link
              key={d.key}
              to={d.href}
              className="flex min-h-11 items-center gap-3 rounded-md px-1 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">
                {d.label}
              </span>
              <div className="h-2.5 flex-1 rounded-full bg-muted" aria-hidden="true">
                <div
                  className="h-2.5 rounded-full bg-brand-steel"
                  style={{ width: `${(d.value / max) * 100}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-xs font-medium tabular-nums">
                {d.value}
              </span>
            </Link>
          ) : (
            <div key={d.key} className="flex min-h-11 items-center gap-3 rounded-md px-1">
              <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">
                {d.label}
              </span>
              <div className="h-2.5 flex-1 rounded-full bg-muted" aria-hidden="true">
                <div
                  className="h-2.5 rounded-full bg-brand-steel"
                  style={{ width: `${(d.value / max) * 100}%` }}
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
