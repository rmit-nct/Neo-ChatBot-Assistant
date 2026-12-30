import { useQuery } from '@tanstack/react-query'
import { BarChart3, FileText, Flag, LogOut, Menu, Users, X } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { Link, NavLink, Outlet, useBeforeUnload, useMatch, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminBackdrop } from '@/components/admin/AdminBackdrop'
import { BrandMark } from '@/components/BrandMark'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { signOut, useSession } from '@/hooks/useSession'
import { useT } from '@/i18n'
import { adminApi as api } from '@/lib/admin-api'
import { cn } from '@/lib/utils'
import type { AdminDrafts } from './admin-drafts'

export function AdminShell() {
  const { t } = useT()
  const { adminEmail } = useSession()
  const navigate = useNavigate()
  const editingEb = useMatch('/admin/eb')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [drafts] = useState<AdminDrafts>(() => ({ eb: null, documents: new Map(), limit: null }))
  const [pending, setPending] = useState<(() => void) | null>(null)

  function hasDrafts() {
    return Boolean(drafts.eb || drafts.limit || drafts.documents.size)
  }
  useBeforeUnload((event) => {
    if (!hasDrafts()) return
    event.preventDefault()
    event.returnValue = ''
  })

  function followLink(event: MouseEvent<HTMLAnchorElement>, to: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    if ((hasDrafts() && to === '/') || (drafts.eb && editingEb && to !== '/admin/eb')) {
      event.preventDefault()
      setPending(() => () => {
        setMobileMenuOpen(false)
        navigate(to)
      })
    } else setMobileMenuOpen(false)
  }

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
    <div
      data-admin-ui=""
      className="min-h-svh lg:flex [--primary:var(--brand-dark-blue)] [--primary-foreground:var(--brand-white)] dark:[--primary:white] dark:[--primary-foreground:var(--brand-dark-blue)]"
    >
      <AdminBackdrop />
      <AlertDialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle>{t('leaveUnsaved')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(drafts.limit || drafts.documents.size ? 'loseAdminChanges' : 'loseEbChanges')}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('keepEditing')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                drafts.eb = null
                pending?.()
              }}
            >
              {t('discardChanges')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-2"
      >
        {t('skipToContent')}
      </a>
      <aside className="flex w-full shrink-0 flex-col border-b border-border bg-card/80 text-foreground backdrop-blur-xl lg:sticky lg:top-0 lg:h-svh lg:w-[248px] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              onClick={(e) => followLink(e, '/')}
              aria-label={t('backToChatbot')}
              title={t('backToChatbot')}
              className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <BrandMark className="size-10 shrink-0" />
            </Link>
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
            className="flex size-11 items-center justify-center rounded-lg hover:bg-foreground/5 hover:text-accent-foreground lg:hidden"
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
                onClick={(e) => followLink(e, to)}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-11 items-center gap-3 rounded-md px-4 py-2 text-sm font-medium',
                    isActive
                      ? 'bg-primary font-semibold text-primary-foreground hover:bg-primary/90'
                      : 'hover:bg-foreground/5 hover:text-accent-foreground',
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
                    <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
                    {badge !== undefined && badge > 0 && (
                      <span className="flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-destructive-foreground dark:bg-destructive-text dark:text-brand-navy">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-3 px-4 py-4">
            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <span className="truncate text-sm text-muted-foreground">
                {adminEmail ?? t('admin')}
              </span>
              <button
                type="button"
                onClick={() =>
                  hasDrafts() ? setPending(() => handleSignOut) : void handleSignOut()
                }
                className="flex h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-foreground/5 hover:text-accent-foreground"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>{t('signOut')}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-6">
        <Outlet context={drafts} />
      </main>
    </div>
  )
}
