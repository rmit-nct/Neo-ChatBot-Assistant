import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Option<T extends string> {
  value: T
  label: ReactNode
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
        'inline-flex h-11 w-fit items-center rounded-lg border border-border bg-card p-0 [.bg-transparent_&]:bg-transparent',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={option.ariaLabel}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex h-full min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium',
            value === option.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}
