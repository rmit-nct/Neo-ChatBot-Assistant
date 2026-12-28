import type { ReactNode } from 'react'
import { AdminPreferences } from './AdminPreferences'

export function AdminPageHeader({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children?: ReactNode
}) {
  return (
    <header className="relative flex flex-wrap items-center justify-between gap-4 pb-5">
      <div className="min-w-0 flex-auto basis-64">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <AdminPreferences />
        {children}
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex items-center gap-2">
        <div className="h-px flex-1 bg-linear-to-r from-transparent via-brand-steel/40 to-brand-amber/40" />
        <div className="size-1.5 rotate-45 rounded-[1px] bg-brand-steel" />
        <div className="h-px flex-1 bg-linear-to-l from-transparent via-brand-steel/40 to-brand-amber/40" />
      </div>
    </header>
  )
}
