import { cn } from '@/lib/utils'
import { LanguageSwitch } from './LanguageSwitch'
import { ThemeToggle } from './ThemeToggle'

export function AdminPreferences({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        '[&_fieldset]:gap-1 [&_fieldset]:border-0 [&_fieldset]:bg-transparent',
        '[&_button]:rounded-md [&_button]:border [&_button]:border-input [&_button]:shadow-xs',
        '[&_button[aria-pressed=false]]:bg-background [&_button[aria-pressed=false]]:text-foreground',
        '[&_button[aria-pressed=false]]:hover:bg-accent [&_button[aria-pressed=false]]:hover:text-accent-foreground',
        'dark:[&_button[aria-pressed=false]]:bg-input/30 dark:[&_button[aria-pressed=false]]:hover:bg-input/50',
        className,
      )}
    >
      <LanguageSwitch />
      <ThemeToggle />
    </div>
  )
}
