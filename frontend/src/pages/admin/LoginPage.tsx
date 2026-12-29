import { AlertCircle, Check, Eye, EyeOff, MessageSquare } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AdminBackdrop } from '@/components/admin/AdminBackdrop'
import { AdminPreferences } from '@/components/admin/AdminPreferences'
import { BrandMark } from '@/components/BrandMark'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { signIn } from '@/hooks/useSession'
import { useT } from '@/i18n'
import { DEMO_ADMIN } from '@/lib/mock-auth'
import { USE_MOCK } from '@/lib/supabase'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginPage() {
  const { t } = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const emailValid = EMAIL_RE.test(email)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: { email?: string; password?: string } = {}
    if (!emailValid) next.email = t('invalidEmail')
    if (!password) next.password = t('invalidPassword')
    setErrors(next)
    setFormError(null)
    if (next.email || next.password) {
      document.getElementById(next.email ? 'email' : 'password')?.focus()
      return
    }
    setSubmitting(true)
    const { error } = await signIn(email, password)
    setSubmitting(false)
    if (error) {
      setFormError(t('wrongCredentials'))
      return
    }
    const from = (location.state as { from?: string } | null)?.from
    navigate(from?.startsWith('/admin/') ? from : '/admin/documents', { replace: true })
  }

  return (
    <div
      data-admin-ui=""
      className="relative flex min-h-svh items-center justify-center p-4 sm:p-8"
    >
      <AdminBackdrop />
      <div className="relative w-full max-w-4xl overflow-visible">
        <div className="relative rounded-3xl border border-border/50 bg-linear-to-br from-brand-steel/15 via-background/90 to-brand-amber/10 px-4 pt-6 pb-8 text-foreground shadow-2xl backdrop-blur-xl sm:px-12 sm:pt-10 sm:pb-24">
          <AdminPreferences className="justify-center sm:justify-end" />

          {/* Centered brand header + form */}
          <div className="relative z-10 mx-auto mt-8 flex max-w-sm flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                aria-label={t('backToChatbot')}
                title={t('backToChatbot')}
                className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <BrandMark className="size-12 shrink-0" />
              </Link>
              <span className="text-2xl font-semibold tracking-tight">{t('appName')}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t('loginSubtitle')}</p>
            <h1 className="mt-7 text-2xl font-medium tracking-tight sm:text-3xl">
              {t('welcomeBack')}
            </h1>

            <form onSubmit={handleSubmit} className="mt-8 w-full space-y-5 text-left" noValidate>
              {formError && (
                <Alert
                  variant="destructive"
                  role="alert"
                  className="border-destructive/40 bg-destructive/10 text-destructive-text"
                >
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-destructive-text">{formError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium text-foreground">
                  {t('email')}
                </Label>
                <div className="relative">
                  <Input
                    id="email"
                    name="email"
                    spellCheck={false}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    type="email"
                    autoComplete="email"
                    placeholder={t('emailPlaceholder')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 bg-card pr-9 dark:bg-card"
                    aria-invalid={Boolean(errors.email)}
                  />
                  {emailValid && (
                    <Check
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-1 size-4 -translate-y-1/2 text-success-text"
                    />
                  )}
                </div>
                {errors.email ? (
                  <p id="email-error" aria-live="polite" className="text-xs text-destructive-text">
                    {errors.email}
                  </p>
                ) : (
                  emailValid && <p className="text-xs text-success-text">{t('emailValidHint')}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium text-foreground">
                  {t('password')}
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    spellCheck={false}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('passwordPlaceholder')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 bg-card pr-11 dark:bg-card"
                    aria-invalid={Boolean(errors.password)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                    className="absolute top-1/2 right-0 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p
                    id="password-error"
                    aria-live="polite"
                    className="text-xs text-destructive-text"
                  >
                    {errors.password}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="mt-2 h-11 w-full bg-brand-navy font-semibold text-brand-white hover:bg-brand-navy/90 dark:bg-white dark:text-brand-navy dark:hover:bg-white/90"
                disabled={submitting}
              >
                {submitting ? t('loading') : t('signIn')}
              </Button>

              {USE_MOCK && (
                <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card/80 px-3 py-2 text-xs text-foreground">
                  <span>{t('demoAccount')}</span>
                  <button
                    type="button"
                    className="font-semibold text-foreground underline underline-offset-4 hover:decoration-brand-steel"
                    onClick={() => {
                      setEmail(DEMO_ADMIN.email)
                      setPassword(DEMO_ADMIN.password)
                      setErrors({})
                      setFormError(null)
                    }}
                  >
                    {t('fillIn')}
                  </button>
                </p>
              )}
            </form>

            <div className="mt-8 flex items-center gap-3 text-xs text-muted-foreground">
              <span>NCT Hub</span>
              <span aria-hidden="true">|</span>
              <span>{t('admin')}</span>
            </div>
          </div>

          {/* Action pills inside the card: bottom-left / bottom-right */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 sm:mt-0">
            <Link
              to="/"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-brand-white shadow-lg transition-colors hover:bg-brand-navy/90 dark:bg-white dark:text-brand-navy dark:hover:bg-white/90 sm:absolute sm:bottom-6 sm:left-6"
            >
              <MessageSquare className="size-3.5" aria-hidden="true" />
              {t('backToChatbot')}
            </Link>
            <a
              href="https://github.com/rmit-nct"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-lg border border-brand-navy/30 px-4 py-2 text-xs font-semibold text-brand-navy transition-colors hover:bg-brand-navy hover:text-brand-white dark:border-white/40 dark:text-white dark:hover:bg-white dark:hover:text-brand-navy sm:absolute sm:right-6 sm:bottom-6"
            >
              {t('needHelp')}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
