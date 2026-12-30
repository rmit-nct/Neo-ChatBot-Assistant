import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/types'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { adminApi as api } from '@/lib/admin-api'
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

  it.each(['New document', 'Edit: Club history 2019–2026'])(
    'returns focus to %s on Escape',
    async (name) => {
      const user = userEvent.setup()
      renderWithProviders(<DocumentsPage />)
      const opener = await screen.findByRole('button', { name })
      opener.focus()
      await user.keyboard('{Enter}')
      await screen.findByRole('dialog')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(opener).toHaveFocus())
    },
  )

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

  it('wraps a 200-character title and keeps the delete actions in a bounded dialog', async () => {
    const user = userEvent.setup()
    const [doc] = await api.listDocuments()
    const title = 'W'.repeat(200)
    vi.spyOn(api, 'listDocuments').mockResolvedValueOnce([{ ...doc, title }])
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByRole('button', { name: `Delete: ${title}` }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveClass('grid-cols-1', 'max-h-[90dvh]', 'overflow-y-auto')
    expect(within(dialog).getByText(/WWWW/)).toHaveClass('wrap-anywhere')
    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeEnabled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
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

  it('paginates after filtering and sorting, limiting selection to visible rows', async () => {
    const user = userEvent.setup()
    const docs = Array.from({ length: 43 }, (_, i) => ({
      id: String(i),
      title: `File ${String(i).padStart(2, '0')}`,
      category: 'about' as const,
      status: 'indexed' as const,
      sourceFile: 'example.pdf',
      updatedAt: '2026-01-01T00:00:00Z',
    }))
    vi.spyOn(api, 'listDocuments').mockResolvedValueOnce([
      ...docs,
      { ...docs[0], id: 'other', title: 'Other' },
    ])
    renderWithProviders(<DocumentsPage />, {
      route: '/admin/documents?q=File&category=about&status=indexed&sort=title&dir=asc&page=2',
    })
    await screen.findByText('File 20')
    expect(rows()).toHaveLength(20)
    expect(screen.queryByText('File 19')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('Select all documents on this page'))
    expect(screen.getByText('20 selected')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(rows()).toHaveLength(3)
    expect(screen.queryByText('20 selected')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await user.type(screen.getByRole('searchbox'), ' 00')
    expect(rows()).toHaveLength(1)
    expect(screen.getByText('File 00')).toBeInTheDocument()
  })

  it('retains edits on cancel and validates a missing title', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByRole('button', { name: /Edit: Club history/ }))
    const title = screen.getByLabelText('Title')
    expect(title).toHaveAttribute('maxlength', '200')
    await user.clear(title)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(title).toHaveFocus()
    await user.type(title, 'Draft')
    await user.keyboard('{Escape}')
    await user.click(await screen.findByText('Keep editing'))
    expect(title).toHaveValue('Draft')
    await user.click(screen.getByText('Cancel'))
    await user.click(screen.getByText('Discard changes'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('reports a stored file after failed ingestion and prevents duplicate upload', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'uploadDocument').mockRejectedValueOnce(
      new ApiError('Document abc was saved, but ingestion failed.', 502),
    )
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByRole('button', { name: 'New document' }))
    await user.type(screen.getByLabelText('Title'), 'Demo')
    await user.upload(screen.getByLabelText('Browse files'), new File(['text'], 'test.txt'))
    await user.click(screen.getByRole('button', { name: 'Upload' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('File saved but indexing failed')
    expect(screen.getByRole('button', { name: 'Upload' })).toBeDisabled()
  })
  it('retries only failed deletions', async () => {
    const user = userEvent.setup()
    const remove = vi.spyOn(api, 'deleteDocument').mockRejectedValueOnce(new Error('offline'))
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByLabelText('Select Executive Board 2026–2027'))
    await user.click(screen.getByLabelText('Select Events and recruitment guide'))
    await user.click(screen.getByText('Delete selected'))
    await user.click(screen.getByText('Confirm'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Deleted 1 of 2')
    await user.click(screen.getByText('Try again'))
    await waitFor(() => expect(rows()).toHaveLength(4))
    expect(remove).toHaveBeenCalledTimes(3)
    expect(remove.mock.calls[2]).toEqual(remove.mock.calls[0])
  })

  it('blocks a stale file selection after choosing an empty replacement', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByRole('button', { name: 'New document' }))
    await user.type(screen.getByLabelText('Title'), 'Demo')
    const input = screen.getByLabelText('Browse files')
    await user.upload(input, new File(['text'], 'old.txt'))
    await user.upload(input, new File([], 'empty.txt'))
    await user.click(screen.getByRole('button', { name: 'Upload' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a file that is not empty.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('keeps title and category searchable after replacing only the file', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await user.click(await screen.findByRole('button', { name: /Edit: Club history/ }))
    await user.upload(
      screen.getByLabelText('Browse files'),
      new File(['replacement'], 'new-history.md'),
    )
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByText('new-history.md')
    await user.type(screen.getByRole('searchbox'), 'history')
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toHaveTextContent('Club history 2019–2026')
    expect(rows()[0]).toHaveTextContent('History')
    expect(rows()[0]).toHaveTextContent('new-history.md')
  })

  it('keeps compact sorting, edit and delete actions tied to the same document', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DocumentsPage />)
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Sort by' }), 'title')
    expect(rows()[0]).toHaveTextContent('Club history')
    await user.click(screen.getByRole('button', { name: 'Sort descending' }))
    const first = within(rows()[0])
    await user.click(first.getByRole('button', { name: 'Edit: Project archive 2026' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Project archive 2026')
    await user.click(screen.getByText('Cancel'))
    await user.click(first.getByRole('button', { name: 'Delete: Project archive 2026' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Project archive 2026')
    await user.click(screen.getByText('Cancel'))
    expect(rows()).toHaveLength(6)
  })
})
