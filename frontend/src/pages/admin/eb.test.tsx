import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { setMockLatency } from '@/lib/mock-api'
import { EbPage } from '@/pages/admin/EbPage'
import { renderWithProviders } from '@/test/utils'

async function renderLoaded() {
  renderWithProviders(<EbPage />)
  await waitFor(() => expect(screen.getByLabelText('Term')).toHaveValue('2025-2026'))
}

describe('current EB form', () => {
  beforeEach(() => {
    setMockLatency(0)
  })

  it('disables save when nothing has changed', async () => {
    await renderLoaded()
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeDisabled()
  })

  it('enables save after an edit and disables it again after discard', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    const term = screen.getByLabelText('Term')
    await user.clear(term)
    await user.type(term, '2026-2027')

    const save = screen.getByRole('button', { name: 'Save and re-index' })
    expect(save).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(term).toHaveValue('2025-2026')
    expect(save).toBeDisabled()
  })

  it('blocks save and explains why when a required field is empty', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    const term = screen.getByLabelText('Term')
    await user.clear(term)
    await user.click(screen.getByRole('button', { name: 'Add member' }))

    expect(screen.getAllByText('Some required fields are empty.').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()

    await user.type(term, '2026-2027')
    // The new, empty member row still keeps the form invalid.
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
  })

  it('removes a member and saves the remaining list', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Remove: President' }))

    const save = screen.getByRole('button', { name: 'Save and re-index' })
    expect(save).toBeEnabled()
    await user.click(save)

    await waitFor(() => expect(save).toBeDisabled())
    expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0)
  })

  it('shows the nothing-changed hint on a pristine form', async () => {
    await renderLoaded()
    expect(screen.getByText('Nothing changed yet.')).toBeInTheDocument()
  })
})
