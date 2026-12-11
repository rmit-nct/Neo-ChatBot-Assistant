import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { setMockLatency } from '@/lib/mock-api'
import { DocumentsPage } from '@/pages/admin/DocumentsPage'
import { renderWithProviders } from '@/test/utils'

function rows() {
  return screen.getAllByTestId('document-row')
}

describe('documents table', () => {
  beforeEach(() => {
    setMockLatency(0)
  })

  it('lists every seed document once loaded', async () => {
    renderWithProviders(<DocumentsPage />)
    expect(screen.getByRole('heading', { name: 'Documents' })).toBeInTheDocument()

    await waitFor(() => expect(rows()).toHaveLength(6))
    expect(screen.getByText('[Document title] About the club')).toBeInTheDocument()
    // Status chips are text, never colour alone.
    expect(screen.getByText('Indexing')).toBeInTheDocument()
    expect(screen.getAllByText('Indexed').length).toBeGreaterThan(0)
  })

  it('filters by title as the user types', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.type(screen.getByRole('searchbox', { name: 'Search by title' }), 'history')

    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(rows()[0]).toHaveTextContent('Club history')
  })

  it('filters by category and combines with search', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.click(screen.getByRole('combobox', { name: 'Category' }))
    await user.click(await screen.findByRole('option', { name: 'projects' }))

    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(rows()[0]).toHaveTextContent('[Document title] Projects 2026')

    await user.type(screen.getByRole('searchbox', { name: 'Search by title' }), 'zzz')
    await waitFor(() =>
      expect(screen.getByText('No documents match your search.')).toBeInTheDocument(),
    )
  })

  it('shows the empty-search state with a way back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.type(screen.getByRole('searchbox', { name: 'Search by title' }), 'nothing-matches')
    await waitFor(() =>
      expect(screen.getByText('No documents match your search.')).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(rows()).toHaveLength(6))
  })

  it("opens the edit dialog with the document's values", async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.click(
      screen.getByRole('button', {
        name: 'Edit: [Document title] Club history',
      }),
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Title')).toHaveValue('[Document title] Club history')
    expect(within(dialog).getByText('history.docx')).toBeInTheDocument()
    expect(within(dialog).getByText('Edit document')).toBeInTheDocument()
  })
})
