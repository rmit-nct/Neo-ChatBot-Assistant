import { useQuery } from '@tanstack/react-query'
import { BarChart3, FileText, Flag, LogOut, Menu, MessageSquare, Users, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { signOut, useSession } from '@/hooks/useSession'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { LanguageSwitch } from './LanguageSwitch'
import { ThemeToggle } from './ThemeToggle'

export function AdminShell() {
  const { t } = useT()
  const { adminEmail } = useSession()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { data: flags } = useQuery({
    queryKey: ['flags'],
    queryFn: api.listFlags,
  })
  const openFlags = flags?.filter((f) => f.status === 'open').length ?? 0

  const navItems = [
    { to: '/admin/documents', icon: FileText, label: t('documents') },
    { to: '/admin/eb', icon: Users, label: t('currentEb') },
    {
      to: '/admin/flags',
      icon: Flag,
      label: t('flags'),
      badge: openFlags,
    },
    { to: '/admin/dashboard', icon: BarChart3, label: t('dashboard') },
  ]

  async function handleSignOut() {
    await signOut()
    toast.success(t('signedOut'))
    navigate('/admin/login')
  }

  return (
    <div className="min-h-svh bg-background lg:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-2"
      >
        {t('skipToContent')}
      </a>
      <aside className="flex w-full shrink-0 flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-svh lg:w-[248px] lg:self-start lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-nct-navy text-xl font-bold text-nct-amber"
            >
              N
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{t('appName')}</p>
              <p className="truncate text-xs text-muted-foreground">{t('admin')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={t('menu')}
            className="flex size-11 items-center justify-center rounded-lg hover:bg-sidebar-accent lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        <div className={cn('flex-col lg:flex lg:flex-1', mobileMenuOpen ? 'flex' : 'hidden')}>
          <nav
            aria-label={t('mainNavigation')}
            className="flex flex-col gap-1 px-2 pb-2 sm:grid sm:grid-cols-2 lg:flex"
          >
            {navItems.map(({ to, icon: Icon, label, badge }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
                    isActive
                      ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                      : 'hover:bg-sidebar-accent/60',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 rounded-full bg-brand-amber"
                      />
                    )}
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{label}</span>
                    {badge !== undefined && badge > 0 && (
                      <span className="flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-destructive-foreground">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-3 px-4 py-4">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <MessageSquare className="size-4" aria-hidden="true" />
              {t('backToChatbot')}
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <LanguageSwitch />
              <ThemeToggle />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-sidebar-border pt-3">
              <span className="truncate text-sm text-muted-foreground">
                {adminEmail ?? t('admin')}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-sidebar-accent"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>{t('signOut')}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  )
}
