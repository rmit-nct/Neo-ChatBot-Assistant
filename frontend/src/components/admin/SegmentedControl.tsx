import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Option<T extends string> {
  value: T
  label: ReactNode
  /** Visible tooltip bubble shown on hover/focus, e.g. the full label. */
  tooltip?: ReactNode
  /** Native hover tooltip, e.g. the full language name. */
  title?: string
  /** Accessible name when `label` is only an icon. */
  ariaLabel?: string
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T
  onChange: (value: T) => void
  options: Option<T>[]
  label: string
  className?: string
}) {
  return (
    <fieldset
      aria-label={label}
      className={cn(
        // `bg-card` sits in the same utility layer as utilities passed through
        // `className`; a plain `bg-*` escape hatch loses on source order, so it
        // is a variant that classes like `[&_button]:…` can override.
        'inline-flex min-h-11 w-fit items-center rounded-lg border border-border bg-card p-0 [.bg-transparent_&]:bg-transparent',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={option.ariaLabel}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={cn(
            'group relative flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium',
            value === option.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
          {option.tooltip && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-full left-1/2 z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {option.tooltip}
            </span>
          )}
        </button>
      ))}
    </fieldset>
  )
}
