import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { DocumentsPage } from '@/pages/admin/DocumentsPage'
import { renderWithProviders } from '@/test/utils'
import { RequireAuth } from './RequireAuth'

vi.mock('@/hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'me' } }, loading: false }),
  signOut: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({
  USE_MOCK: false,
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'test' } } }) } },
}))
afterEach(() => vi.unstubAllGlobals())
function renderAdmin() {
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<DocumentsPage />} />
      </Route>
    </Routes>,
  )
}
it.each([401, 403, 503])('blocks protected queries on membership error %i', async (status) => {
  const request = vi.fn().mockResolvedValue(new Response('error', { status }))
  vi.stubGlobal('fetch', request)
  renderAdmin()
  await screen.findByRole('alert')
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(
    expect.stringMatching(/\/admin\/me$/),
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test' }) }),
  )
  expect(screen.queryByText('Documents')).not.toBeInTheDocument()
})
it('rejects membership for a different account', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id: 'other' })))
  renderAdmin()
  expect(await screen.findByRole('alert')).toHaveTextContent('no admin access')
})
it('requests the original on demand after membership succeeds', async () => {
  const user = userEvent.setup()
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: 'me' }))
    .mockResolvedValueOnce(
      Response.json([
        {
          id: 'abc',
          title: 'Board',
          source_path: 'abc/board.pdf',
          category: 'eb',
          updated_at: '2026-12-28T00:00:00Z',
          chunk_count: 1,
        },
      ]),
    )
    .mockResolvedValueOnce(Response.json({ url: 'https://example.org/board.pdf', expires_in: 300 }))
  vi.stubGlobal('fetch', request)
  renderAdmin()
  const button = await screen.findByRole('button', { name: 'Open original file Board' })
  expect(request).toHaveBeenCalledTimes(2)
  await user.click(button)
  expect(await screen.findByRole('link', { name: 'Open original file' })).toHaveAttribute(
    'href',
    'https://example.org/board.pdf',
  )
  expect(request.mock.calls[2][0]).toMatch(/\/admin\/documents\/abc\/file$/)
})
