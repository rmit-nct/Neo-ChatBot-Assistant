import { cn } from '@/lib/utils'
import { LanguageSwitch } from './LanguageSwitch'
import { ThemeToggle } from './ThemeToggle'

export function AdminPreferences({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <LanguageSwitch />
      <ThemeToggle />
    </div>
  )
}
