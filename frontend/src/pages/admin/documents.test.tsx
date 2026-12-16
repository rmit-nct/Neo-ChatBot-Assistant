import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { api } from '@/lib/api'
import { resetMockData, setMockLatency } from '@/lib/mock-api'
import { DocumentsPage } from '@/pages/admin/DocumentsPage'
import { renderWithProviders } from '@/test/utils'

function rows() {
  return screen.getAllByTestId('document-row')
}

describe('documents table', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('lists every seed document once loaded', async () => {
    renderWithProviders(<DocumentsPage />)
    expect(screen.getByRole('heading', { name: 'Documents' })).toBeInTheDocument()

    await waitFor(() => expect(rows()).toHaveLength(6))
    expect(screen.getByText('NCT club overview')).toBeInTheDocument()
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
    await user.click(await screen.findByRole('option', { name: 'Projects' }))

    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(rows()[0]).toHaveTextContent('Project archive 2026')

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
        name: 'Edit: Club history 2019–2026',
      }),
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Club history 2019–2026')
    expect(within(dialog).getByText('history.docx')).toBeInTheDocument()
    expect(within(dialog).getByText('Edit document')).toBeInTheDocument()
  })

  it('sorts rows by title when the column header is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.click(screen.getByRole('button', { name: 'Title' }))

    expect(rows()[0]).toHaveTextContent('Club history 2019–2026')
    expect(screen.getByRole('columnheader', { name: 'Title' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
  })

  it('deletes selected documents in bulk after confirmation', async () => {
    const user = userEvent.setup()
    const deleteSpy = vi.spyOn(api, 'deleteDocument')
    renderWithProviders(<DocumentsPage />)
    await waitFor(() => expect(rows()).toHaveLength(6))

    await user.click(screen.getByRole('checkbox', { name: 'Select Executive Board 2026–2027' }))
    await user.click(screen.getByRole('checkbox', { name: 'Select Events and recruitment guide' }))

    expect(screen.getByText('2 selected')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete selected' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(deleteSpy).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(rows()).toHaveLength(4))
    expect(screen.queryByText('2 selected')).not.toBeInTheDocument()
  })
})
