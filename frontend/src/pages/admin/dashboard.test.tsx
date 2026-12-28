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
