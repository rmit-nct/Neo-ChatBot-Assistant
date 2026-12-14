import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SourceCitation } from './SourceCitation'

const source = { document_id: 'example', title: 'Member guide', section: '001-en / about' }

describe('SourceCitation', () => {
  it('allows tab focus and toggles a source preview without navigating', async () => {
    const user = userEvent.setup()
    render(<SourceCitation source={{ ...source, excerpt: 'Where?\nThe library.' }} />)
    const summary = screen.getByText(/Member guide/).closest('summary')
    expect(summary).toBeInTheDocument()
    await user.tab()
    expect(summary).toHaveFocus()
    await user.click(screen.getByText(/Member guide/))
    expect(summary?.parentElement).toHaveAttribute('open')
    expect(screen.getByText('The library.')).toBeVisible()
    await user.click(screen.getByText(/Member guide/))
    expect(summary?.parentElement).not.toHaveAttribute('open')
  })
  it('keeps approved URLs clickable and rejects executable links', () => {
    const { rerender } = render(
      <SourceCitation source={{ ...source, url: 'https://example.org/guide' }} />,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.org/guide')
    rerender(<SourceCitation source={{ ...source, url: 'javascript:alert(1)' }} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(/Member guide/)).toBeVisible()
  })
})
