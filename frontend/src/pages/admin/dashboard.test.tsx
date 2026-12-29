import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { api } from '@/lib/api'
import { resetMockData, setMockLatency } from '@/lib/mock-api'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { renderWithProviders } from '@/test/utils'

describe('dashboard', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('exposes daily values from the selected range by keyboard and draws no bar for zero', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'getStats').mockResolvedValueOnce({
      perDay: Array.from({ length: 7 }, (_, i) => ({ date: `2026-03-0${i + 1}`, count: 0 })),
      topics: [],
      topFlagged: [],
    })
    renderWithProviders(<DashboardPage />, { route: '/admin/dashboard?range=7' })
    const summary = await screen.findByText('View daily counts')
    summary.focus()
    await user.keyboard('{Enter}')
    const table = screen.getByRole('table', { name: 'Questions per day' }) as HTMLTableElement
    expect(table.rows).toHaveLength(8)
    expect(table.rows[1].cells[0]).toHaveTextContent('1 Mar 2026')
    expect(table.rows[1].cells[1]).toHaveTextContent('0')
    expect(screen.getByTitle('1 Mar 2026: 0').lastElementChild).toHaveStyle({ height: '0%' })
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('button', { name: '14 days' }))
    await screen.findByText('Questions (14 days)')
    await user.click(screen.getByText('View daily counts'))
    expect(
      screen.getByRole('table', { name: 'Questions per day' }).querySelectorAll('tbody tr'),
    ).toHaveLength(14)
  })

  it('loads stats, charts, flagged answers and rate limit', async () => {
    const statsSpy = vi.spyOn(api, 'getStats')
    renderWithProviders(<DashboardPage />, { route: '/admin/dashboard' })

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Questions per day' })).toBeInTheDocument(),
    )
    expect(statsSpy).toHaveBeenCalledWith(14)
    expect(screen.getByText('Questions (14 days)')).toBeInTheDocument()
    expect(screen.getByText('Indexed docs')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most asked topics' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Most flagged answers' })).toBeInTheDocument()
    expect(screen.getAllByText('Who is the current president of NCT?').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Rate limit per IP' })).toBeInTheDocument()
  })

  it('links the document breakdown and flagged answer table to the matching admin views', async () => {
    renderWithProviders(<DashboardPage />, { route: '/admin/dashboard' })
    expect(await screen.findByText('83.3%')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Indexing 1' })).toHaveAttribute(
      'href',
      '/admin/documents?status=indexing',
    )
    expect(screen.getByRole('table', { name: 'Most flagged answers' })).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Who is the current president of NCT?' }),
    ).toHaveAttribute('href', '/admin/flags?flag=f1')
  })

  it('reloads stats when the range changes', async () => {
    const user = userEvent.setup()
    const statsSpy = vi.spyOn(api, 'getStats')
    renderWithProviders(<DashboardPage />, { route: '/admin/dashboard' })

    await waitFor(() => expect(statsSpy).toHaveBeenCalledWith(14))

    await user.click(screen.getByRole('button', { name: '7 days' }))

    await waitFor(() => expect(statsSpy).toHaveBeenCalledWith(7))
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Questions (7 days)')).toBeInTheDocument()
  })

  it('restores the reporting period from a shared URL', async () => {
    renderWithProviders(<DashboardPage />, { route: '/admin/dashboard?range=30' })
    expect(await screen.findByText('Questions (30 days)')).toBeInTheDocument()
  })

  it('keeps limits available when statistics fail', async () => {
    vi.spyOn(api, 'getStats').mockRejectedValueOnce(new Error('offline'))
    renderWithProviders(<DashboardPage />)
    await screen.findByRole('alert')
    expect(await screen.findByLabelText('Questions')).toHaveValue(20)
  })
  it('keeps limits available without any usage data', async () => {
    vi.spyOn(api, 'getStats').mockResolvedValueOnce({ perDay: [], topics: [], topFlagged: [] })
    renderWithProviders(<DashboardPage />)
    await screen.findByText('No usage data yet.')
    expect(await screen.findByLabelText('Questions')).toHaveValue(20)
  })
  it('distinguishes unavailable counts from zero', async () => {
    vi.spyOn(api, 'listDocuments').mockRejectedValueOnce(new Error('offline'))
    vi.spyOn(api, 'listFlags').mockRejectedValueOnce(new Error('offline'))
    renderWithProviders(<DashboardPage />)
    expect(await screen.findAllByText('Unavailable')).toHaveLength(2)
  })
})
