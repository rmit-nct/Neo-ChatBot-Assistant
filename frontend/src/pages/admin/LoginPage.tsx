import { AlertCircle, Check, Eye, EyeOff, MessageSquare } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LanguageSwitch } from '@/components/admin/LanguageSwitch'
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
    <div className="relative flex min-h-svh items-center justify-center bg-[#1e2235] p-4 sm:p-8">
      <meta name="theme-color" content="#1e2235" />
      <div className="relative w-full max-w-4xl overflow-visible">
        <div className="relative overflow-hidden rounded-3xl bg-[#2c334c] px-6 pt-10 pb-24 text-white shadow-2xl ring-1 ring-white/10 sm:px-12 sm:pt-14 sm:pb-24">
          {/* Decorative top-left layered organic shapes */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 260"
            className="pointer-events-none absolute -top-10 -left-10 size-52 opacity-90 sm:size-64"
          >
            <path
              d="M0,0 C140,0 230,50 250,150 C140,160 50,110 0,0 Z"
              fill="#3c5199"
              opacity="0.85"
            />
            <path
              d="M0,0 C95,20 155,95 145,220 C55,190 10,115 0,0 Z"
              fill="#5095aa"
              opacity="0.75"
            />
            <path
              d="M0,0 C115,10 175,65 180,145 C100,135 40,85 0,0 Z"
              fill="#f8b73a"
              opacity="0.22"
            />
          </svg>

          {/* Top-right language switcher */}
          <div className="relative z-10 flex justify-end">
            <div className="rounded-lg bg-white/10 p-0.5 text-white [&_button]:text-white/80 [&_button[aria-pressed='true']]:bg-white/20 [&_button[aria-pressed='true']]:text-white [&_button:hover]:text-white">
              <LanguageSwitch className="border-white/20 bg-transparent" />
            </div>
          </div>

          {/* Centered brand header + form */}
          <div className="relative z-10 mx-auto mt-2 flex max-w-sm flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                aria-label={t('backToChatbot')}
                title={t('backToChatbot')}
                className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
              >
                <BrandMark className="size-12 shrink-0" variant="dark" />
              </Link>
              <span className="text-2xl font-semibold tracking-tight">{t('appName')}</span>
            </div>
            <p className="mt-1.5 text-xs text-white/70">{t('loginSubtitle')}</p>
            <h1 className="mt-7 text-2xl font-medium tracking-tight sm:text-3xl">
              {t('welcomeBack')}
            </h1>

            <form onSubmit={handleSubmit} className="mt-8 w-full space-y-5 text-left" noValidate>
              {formError && (
                <Alert
                  variant="destructive"
                  role="alert"
                  className="border-red-400/40 bg-red-500/15 text-red-100"
                >
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-red-100">{formError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium text-white/80">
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
                    className="h-11 rounded-none border-0 border-b border-white/30 bg-transparent pr-9 pl-0 text-white shadow-none placeholder:text-white/65 focus-visible:border-nct-amber focus-visible:ring-0"
                    aria-invalid={Boolean(errors.email)}
                  />
                  {emailValid && (
                    <Check
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-1 size-4 -translate-y-1/2 text-nct-amber"
                    />
                  )}
                </div>
                {errors.email ? (
                  <p id="email-error" aria-live="polite" className="text-xs text-red-300">
                    {errors.email}
                  </p>
                ) : (
                  emailValid && <p className="text-xs text-nct-amber">{t('emailValidHint')}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium text-white/80">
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
                    className="h-11 rounded-none border-0 border-b border-white/30 bg-transparent pr-11 pl-0 text-white shadow-none placeholder:text-white/65 focus-visible:border-nct-amber focus-visible:ring-0"
                    aria-invalid={Boolean(errors.password)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                    className="absolute top-1/2 right-0 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-nct-amber/90 hover:text-nct-amber"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" aria-live="polite" className="text-xs text-red-300">
                    {errors.password}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="mt-2 h-11 w-full bg-nct-amber font-semibold text-nct-navy hover:bg-nct-amber/90"
                disabled={submitting}
              >
                {submitting ? t('loading') : t('signIn')}
              </Button>

              {USE_MOCK && (
                <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs text-white/80">
                  <span>{t('demoAccount')}</span>
                  <button
                    type="button"
                    className="font-semibold text-nct-amber underline underline-offset-4 hover:text-nct-amber/80"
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

            <div className="mt-8 flex items-center gap-3 text-xs text-white/60">
              <span>NCT Hub</span>
              <span aria-hidden="true">|</span>
              <span>{t('admin')}</span>
            </div>
          </div>

          {/* Action pills inside the card: bottom-left / bottom-right */}
          <div className="mt-8 flex items-center justify-between gap-2 sm:mt-0">
            <Link
              to="/"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-nct-navy px-4 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-nct-navy/90 sm:absolute sm:bottom-6 sm:left-6"
            >
              <MessageSquare className="size-3.5" aria-hidden="true" />
              {t('backToChatbot')}
            </Link>
            <a
              href="https://github.com/rmit-nct"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-lg bg-white px-4 py-2 text-xs font-semibold text-nct-navy shadow-lg transition-colors hover:bg-white/90 sm:absolute sm:right-6 sm:bottom-6"
            >
              {t('needHelp')}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
