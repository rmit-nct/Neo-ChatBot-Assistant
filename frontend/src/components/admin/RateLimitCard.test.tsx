import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { RateLimitCard } from '@/components/admin/RateLimitCard'
import { api } from '@/lib/api'
import { resetMockData, setMockLatency } from '@/lib/mock-api'
import { renderWithProviders } from '@/test/utils'

describe('RateLimitCard', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('loads the current limit and keeps save disabled until changed', async () => {
    renderWithProviders(<RateLimitCard />)

    const questions = await screen.findByLabelText('Questions')
    const minutes = screen.getByLabelText('Per (minutes)')
    const save = screen.getByRole('button', { name: 'Save limit' })

    expect(questions).toHaveValue(20)
    expect(minutes).toHaveValue(10)
    expect(save).toBeDisabled()
  })

  it('validates empty/invalid values before allowing save', async () => {
    const user = userEvent.setup()
    renderWithProviders(<RateLimitCard />)

    const questions = await screen.findByLabelText('Questions')
    await user.clear(questions)

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number of 1 or more.')
    expect(screen.getByRole('button', { name: 'Save limit' })).toBeDisabled()
  })

  it('saves a changed limit through the API', async () => {
    const user = userEvent.setup()
    const saveSpy = vi.spyOn(api, 'saveRateLimit')
    renderWithProviders(<RateLimitCard />)

    const questions = await screen.findByLabelText('Questions')
    const save = screen.getByRole('button', { name: 'Save limit' })

    await user.clear(questions)
    await user.type(questions, '30')
    expect(save).toBeEnabled()

    await user.click(save)

    await waitFor(() => expect(saveSpy).toHaveBeenCalledWith({ questions: 30, perMinutes: 10 }))
    await waitFor(() => expect(save).toBeDisabled())
    expect(screen.getByLabelText('Questions')).toHaveValue(30)
  })
})
