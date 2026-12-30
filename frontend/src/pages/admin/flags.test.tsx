import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { adminApi as api } from '@/lib/admin-api'
import { resetMockData, setMockLatency } from '@/lib/mock-api'
import { FlagsPage } from '@/pages/admin/FlagsPage'
import { renderWithProviders } from '@/test/utils'

function SearchParams() {
  return <output data-testid="params">{useLocation().search}</output>
}

describe('flagged answers', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it.each(['flag=missing', 'flag=', 'status=open&flag=f5', 'q=president&flag=f2'])(
    'never substitutes an actionable answer for an unavailable link (%s)',
    async (params) => {
      const user = userEvent.setup()
      renderWithProviders(<FlagsPage />, { route: `/admin/flags?${params}` })
      await screen.findByText(/This report is unavailable/)
      expect(screen.queryByRole('button', { name: 'Mark as resolved' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Fix the document' })).not.toBeInTheDocument()
      const first = screen.getByRole('button', { name: 'Who is the current president of NCT?' })
      expect(first).toHaveAttribute('aria-pressed', 'false')
      await user.click(first)
      expect(await screen.findByRole('button', { name: 'Mark as resolved' })).toBeEnabled()
    },
  )

  it('clears a resolved deep link from the Open filter and focuses the next visible row', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <SearchParams />
        <FlagsPage />
      </>,
      { route: '/admin/flags?status=open&flag=f1' },
    )
    await user.click(await screen.findByRole('button', { name: 'Mark as resolved' }))
    await waitFor(() => expect(screen.getByTestId('params')).not.toHaveTextContent('flag='))
    expect(screen.getByTestId('params')).toHaveTextContent('status=open')
    const next = screen.getByRole('button', { name: 'When did NCT start?' })
    await waitFor(() => expect(next).toHaveFocus())
    expect(next).toHaveAttribute('aria-pressed', 'true')
  })

  it('respects a new selection while an older resolution is still in flight', async () => {
    const user = userEvent.setup()
    let finish = () => {}
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const resolveFlag = api.resolveFlag.bind(api)
    vi.spyOn(api, 'resolveFlag').mockImplementationOnce(async (id) => {
      await pending
      return resolveFlag(id)
    })
    renderWithProviders(
      <>
        <SearchParams />
        <FlagsPage />
      </>,
      { route: '/admin/flags?status=open&flag=f1' },
    )
    await user.click(await screen.findByRole('button', { name: 'Mark as resolved' }))
    const next = screen.getByRole('button', { name: 'What projects has NCT run?' })
    await user.click(next)
    finish()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Who is the current president of NCT?' }),
      ).not.toBeInTheDocument(),
    )
    expect(next).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('params')).toHaveTextContent('flag=f3')
  })

  it('focuses search after resolving the last matching open report', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FlagsPage />, { route: '/admin/flags?status=open&q=president&flag=f1' })
    await user.click(await screen.findByRole('button', { name: 'Mark as resolved' }))
    await screen.findByText('No flagged answers.')
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Mark as resolved' })).not.toBeInTheDocument()
  })

  it('keeps the question, source, status and date together with full-height filters', async () => {
    renderWithProviders(<FlagsPage />)
    const question = await screen.findByRole('button', {
      name: 'Who is the current president of NCT?',
    })
    const row = question.closest('tr')
    expect(row).toHaveTextContent('Executive Board 2026–2027')
    expect(row).toHaveTextContent('Open')
    expect(row?.querySelector('time')).toHaveAttribute('datetime')
    expect(screen.getByRole('button', { name: 'Open' })).toHaveClass('min-h-11')
  })

  it('lists flags and opens the first open flag in the detail panel', async () => {
    renderWithProviders(<FlagsPage />, { route: '/admin/flags' })

    // The question shows in both the table row and the detail panel.
    await waitFor(() =>
      expect(screen.getAllByText('Who is the current president of NCT?').length).toBeGreaterThan(0),
    )
    expect(
      screen.getByText(
        'The current president is Mai Anh Nguyen. She has led the club since the 2026–2027 term.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('7 flags')).toBeInTheDocument()
    expect(
      screen.getByText('Flags are anonymous. No name, email or IP address is stored.'),
    ).toBeInTheDocument()
  })

  it('searches flags and shows status counts', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FlagsPage />, { route: '/admin/flags' })

    await waitFor(() =>
      expect(screen.getAllByText('Who is the current president of NCT?').length).toBeGreaterThan(0),
    )
    expect(screen.getByRole('button', { name: 'All' })).toHaveTextContent('5')

    await user.type(screen.getByRole('searchbox', { name: 'Search flagged answers' }), 'president')

    await waitFor(() => expect(screen.queryByText('When did NCT start?')).not.toBeInTheDocument())
    expect(screen.getAllByText('Who is the current president of NCT?').length).toBeGreaterThan(0)
  })

  it('marks the selected flag as resolved through the API', async () => {
    const user = userEvent.setup()
    const resolveSpy = vi.spyOn(api, 'resolveFlag')
    renderWithProviders(<FlagsPage />, { route: '/admin/flags?flag=f2' })

    await waitFor(() =>
      expect(
        screen.getByText(
          'NCT was founded in 2019 and has run club projects and bonding events every year since.',
        ),
      ).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: 'Mark as resolved' }))

    await waitFor(() => expect(resolveSpy).toHaveBeenCalledWith('f2'))
    await waitFor(async () => {
      const flags = await api.listFlags()
      expect(flags.find((f) => f.id === 'f2')?.status).toBe('resolved')
    })
    // The button disappears for a resolved flag.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Mark as resolved' })).not.toBeInTheDocument(),
    )
  })

  it('opens a deep link on the right page and preserves search while paging', async () => {
    const user = userEvent.setup()
    const [seed] = await api.listFlags()
    vi.spyOn(api, 'listFlags').mockResolvedValueOnce(
      Array.from({ length: 24 }, (_, i) => ({
        ...seed,
        id: String(i),
        status: 'open' as const,
        question: `Example ${i}`,
      })),
    )
    renderWithProviders(<FlagsPage />, { route: '/admin/flags?q=Example&status=open&flag=23' })
    await screen.findByText('Page 2 of 2')
    expect(screen.getByRole('button', { name: 'Example 23' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByRole('searchbox')).toHaveValue('Example')
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.queryByText('Example 23')).not.toBeInTheDocument()
  })

  it('moves keyboard focus to the chosen details and returns to the same question', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FlagsPage />, { route: '/admin/flags' })
    const row = await screen.findByRole('button', { name: 'When did NCT start?' })
    const panel = screen.getByRole('complementary', { name: 'Flag details' })
    expect(row).toHaveAttribute('aria-controls', panel.id)
    row.focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(panel).toHaveFocus())
    expect(panel).toHaveAccessibleDescription('When did NCT start?')
    expect(panel.querySelector('p')).toHaveClass('text-pretty')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Back to list' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(row).toHaveFocus()
    await user.keyboard(' ')
    await waitFor(() => expect(panel).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Back to list' }))
    expect(row).toHaveFocus()
  })
})
