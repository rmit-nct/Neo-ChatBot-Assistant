import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(async () => ({
    data: { session: null, user: null },
    error: { message: 'Invalid login credentials' },
  })),
}))

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: {
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signOut: vi.fn(async () => ({ error: null })),
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: () => {} } },
      })),
    },
  },
}))

import { RequireAuth } from '@/components/admin/RequireAuth'
import { resetSessionForTests, signIn } from '@/hooks/useSession'
import { DEMO_ADMIN, resetMockSessionForTests } from '@/lib/mock-auth'
import { LoginPage } from '@/pages/admin/LoginPage'
import { renderWithProviders } from '@/test/utils'

const SESSION_KEY = 'neo-mock-session'

function seedSignedIn() {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      email: DEMO_ADMIN.email,
      name: DEMO_ADMIN.name,
      startedAt: new Date().toISOString(),
    }),
  )
}

describe('admin auth', () => {
  beforeEach(() => {
    resetSessionForTests()
    resetMockSessionForTests()
    mocks.signInWithPassword.mockClear()
  })

  it('uses theme-aware sign-in fields and offers the chat appearance controls', () => {
    renderWithProviders(<LoginPage />)
    expect(screen.getByRole('main')).toContainElement(screen.getByLabelText('Email'))
    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument()
    const logo = document.querySelector('img[src="/branding/nct-logo-light.png"]')
    expect(logo).toHaveClass('dark:hidden')
    for (const label of ['Email', 'Password']) {
      expect(screen.getByLabelText(label)).toHaveClass('placeholder:text-muted-foreground')
    }
  })

  it('signs in with the demo account and never calls Supabase', async () => {
    const result = await signIn(DEMO_ADMIN.email, DEMO_ADMIN.password)
    expect(result.error).toBeNull()
    expect(mocks.signInWithPassword).not.toHaveBeenCalled()
    expect(sessionStorage.getItem(SESSION_KEY)).toContain(DEMO_ADMIN.email)
  })

  it('rejects a wrong password with the normal error', async () => {
    const result = await signIn(DEMO_ADMIN.email, 'wrong-password')
    expect(result.error).not.toBeNull()
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('rejects an unknown email', async () => {
    const result = await signIn('someone@else.demo', DEMO_ADMIN.password)
    expect(result.error).not.toBeNull()
  })

  it('shows the error message on the login page for wrong credentials', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />, { route: '/admin/login' })

    await user.type(screen.getByLabelText('Email'), DEMO_ADMIN.email)
    await user.type(screen.getByLabelText('Password'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Wrong email or password. Try again.')).toBeInTheDocument()
  })

  it('fills in the demo email from the hint without printing the password', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />, { route: '/admin/login' })

    expect(screen.getByText(/admin@neo\.demo/)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(DEMO_ADMIN.password)

    await user.click(screen.getByRole('button', { name: 'Fill in' }))
    expect(screen.getByLabelText('Email')).toHaveValue(DEMO_ADMIN.email)
  })

  it('redirects to the login page when there is no session', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<p>login screen</p>} />
        <Route element={<RequireAuth />}>
          <Route path="/admin/documents" element={<p>documents screen</p>} />
        </Route>
      </Routes>,
      { route: '/admin/documents' },
    )

    await waitFor(() => expect(screen.getByText('login screen')).toBeInTheDocument())
    expect(screen.queryByText('documents screen')).not.toBeInTheDocument()
  })

  it('renders protected content when a mock session exists', async () => {
    seedSignedIn()
    resetSessionForTests()

    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<p>login screen</p>} />
        <Route element={<RequireAuth />}>
          <Route path="/admin/documents" element={<p>documents screen</p>} />
        </Route>
      </Routes>,
      { route: '/admin/documents' },
    )

    await waitFor(() => expect(screen.getByText('documents screen')).toBeInTheDocument())
  })

  it('associates login errors with the fields and focuses the first invalid input', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />)
    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('name', 'email')
    expect(email).toHaveAttribute('spellcheck', 'false')
    expect(screen.getByLabelText('Password')).toHaveAttribute('name', 'password')
    const submit = screen.getByRole('button', { name: 'Sign in' })
    await user.click(submit)
    expect(email).toHaveFocus()
    expect(email).toHaveAccessibleDescription('Enter a valid email address.')
    await user.type(email, DEMO_ADMIN.email)
    await user.click(submit)
    expect(screen.getByLabelText('Password')).toHaveFocus()
  })
})
