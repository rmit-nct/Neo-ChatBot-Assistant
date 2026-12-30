import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { resetSessionForTests, signIn } from '@/hooks/useSession'
import { I18nProvider } from '@/i18n'
import { adminApi } from '@/lib/admin-api'
import { resetMockData, setMockLatency } from '@/lib/mock-api'
import { DEMO_ADMIN, resetMockSessionForTests } from '@/lib/mock-auth'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

function renderAdmin(route: string) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [route] })
  render(
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>,
  )
  return async (delta: number) => {
    await act(async () => {
      await router.navigate(delta)
    })
  }
}

function leavingWouldWarn() {
  return !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
}

describe('signed-in Admin navigation', () => {
  beforeEach(async () => {
    resetSessionForTests()
    resetMockSessionForTests()
    resetMockData()
    setMockLatency(0)
    await signIn(DEMO_ADMIN.email, DEMO_ADMIN.password)
  })

  it('restores a linked edit after Back and Forward and clears it after discard', async () => {
    const user = userEvent.setup()
    const move = renderAdmin('/admin/flags?flag=f2')
    await user.click(await screen.findByRole('link', { name: 'Fix the document' }))
    const title = await screen.findByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'History draft')
    expect(leavingWouldWarn()).toBe(true)
    await move(-1)
    await screen.findByRole('link', { name: 'Fix the document' })
    await move(1)
    expect(await screen.findByLabelText('Title')).toHaveValue('History draft')
    await user.keyboard('{Escape}')
    await user.click(within(screen.getByRole('alertdialog')).getByText('Discard changes'))
    await waitFor(() => expect(leavingWouldWarn()).toBe(false))
    await user.click(await screen.findByRole('button', { name: /Edit: Club history/ }))
    expect(screen.getByLabelText('Title')).toHaveValue('Club history 2019–2026')
  })

  it('restores the original File and title in a new document, then clears the saved draft', async () => {
    const user = userEvent.setup()
    const upload = vi.spyOn(adminApi, 'uploadDocument')
    const move = renderAdmin('/admin/dashboard')
    await user.click(await screen.findByRole('link', { name: 'Documents' }))
    await user.click(await screen.findByRole('button', { name: 'New document' }))
    await user.type(screen.getByLabelText('Title'), 'A new guide')
    const file = new File(['example'], 'guide.txt')
    await user.upload(screen.getByLabelText('Browse files'), file)
    await move(-1)
    await screen.findByLabelText('Questions')
    await move(1)
    expect(await screen.findByLabelText('Title')).toHaveValue('A new guide')
    expect(screen.getByText(/guide.txt/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Upload' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(upload.mock.calls[0][0]).toBe(file)
    expect(leavingWouldWarn()).toBe(false)
    await user.click(screen.getByRole('button', { name: 'New document' }))
    expect(screen.getByLabelText('Title')).toHaveValue('')
    expect(within(screen.getByRole('dialog')).queryByText(/guide.txt/)).not.toBeInTheDocument()
  })

  it('keeps a rate-limit edit through a link and Back, until explicitly discarded', async () => {
    const user = userEvent.setup()
    const move = renderAdmin('/admin/dashboard')
    const limit = await screen.findByLabelText('Questions')
    await user.clear(limit)
    await user.type(limit, '57')
    await user.click(screen.getByRole('link', { name: /Indexed docs/ }))
    await screen.findByRole('heading', { name: 'Documents' })
    expect(leavingWouldWarn()).toBe(true)
    await move(-1)
    expect(await screen.findByLabelText('Questions')).toHaveValue(57)
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(screen.getByLabelText('Questions')).toHaveValue(20)
    expect(leavingWouldWarn()).toBe(false)
  })

  it('keeps the sidebar scrollable and clears unsaved values across sign-out', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/dashboard')
    const limit = await screen.findByLabelText('Questions')
    expect(screen.getByRole('complementary')).toHaveClass('lg:overflow-y-auto')
    const badge = await screen.findByRole('link', { name: /Flagged answers/ })
    expect(await within(badge).findByText('3')).toHaveClass(
      'dark:bg-destructive-text',
      'dark:text-brand-navy',
    )
    await user.clear(limit)
    await user.type(limit, '91')
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await user.click(within(screen.getByRole('alertdialog')).getByText('Discard changes'))
    await user.click(await screen.findByRole('button', { name: 'Fill in' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.click(await screen.findByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByLabelText('Questions')).toHaveValue(20)
  })
})
