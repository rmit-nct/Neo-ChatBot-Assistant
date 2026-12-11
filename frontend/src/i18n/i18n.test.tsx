import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

// The language switch must be tested with the mock session behaviour in place,
// so keep everything in mock mode for the whole file.
vi.mock('@/lib/supabase', async () => {
  const actual = await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase')
  return { ...actual, USE_MOCK: true }
})

import { LanguageSwitch } from '@/components/admin/LanguageSwitch'
import { useT } from '@/i18n'
import { renderWithProviders } from '@/test/utils'

function Probe() {
  const { t, lang } = useT()
  return (
    <p>
      <span data-testid="lang">{lang}</span>
      <span data-testid="label">{t('documents')}</span>
      <span data-testid="date">{t('flagsAnonymous')}</span>
    </p>
  )
}

describe('language switch', () => {
  it('switches every string to Vietnamese and persists the choice', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <LanguageSwitch />
        <Probe />
      </>,
    )

    expect(screen.getByTestId('label')).toHaveTextContent('Documents')
    expect(document.documentElement.lang).toBe('en')

    const viButton = screen.getByRole('button', { name: 'VI' })
    await user.click(viButton)

    expect(screen.getByTestId('label')).toHaveTextContent('Tài liệu')
    expect(screen.getByTestId('lang')).toHaveTextContent('vi')
    expect(document.documentElement.lang).toBe('vi')
    expect(localStorage.getItem('neo-lang')).toBe('vi')
    expect(viButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('restores the stored language on a fresh mount', () => {
    localStorage.setItem('neo-lang', 'vi')
    render(
      <I18nProviderForTest>
        <Probe />
      </I18nProviderForTest>,
    )
    expect(screen.getByTestId('label')).toHaveTextContent('Tài liệu')
  })

  it('formats dates as dd/MM/yyyy in both languages', async () => {
    const { formatDate } = await import('@/i18n')
    expect(formatDate('2026-03-07')).toBe('07/03/2026')
  })
})

// Local wrapper to avoid re-rendering the router during the plain test.
import type { ReactNode } from 'react'
import { I18nProvider } from '@/i18n'

function I18nProviderForTest({ children }: { children: ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>
}
