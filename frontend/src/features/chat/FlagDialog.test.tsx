import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n'
import { FlagDialog } from './FlagDialog'

function renderDialog(onSubmit = vi.fn().mockResolvedValue(true)) {
  const onOpenChange = vi.fn()
  render(
    <I18nProvider>
      <FlagDialog open onOpenChange={onOpenChange} onSubmit={onSubmit} />
    </I18nProvider>,
  )
  return { onSubmit, onOpenChange }
}

describe('FlagDialog', () => {
  it('sends the reason and comment, then closes', async () => {
    const user = userEvent.setup()
    const { onSubmit, onOpenChange } = renderDialog()

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Report this answer')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Details (optional)'), 'The EB changed')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).toHaveBeenCalledWith('wrong', 'The EB changed')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('lets the visitor pick a different reason', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderDialog()

    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'The answer is outdated' }))
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).toHaveBeenCalledWith('outdated', '')
  })

  it('stays open when the report fails', async () => {
    const user = userEvent.setup()
    const { onSubmit, onOpenChange } = renderDialog(vi.fn().mockResolvedValue(false))

    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })

  it('cancels without sending', async () => {
    const user = userEvent.setup()
    const { onSubmit, onOpenChange } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('caps the comment at 1000 characters', () => {
    renderDialog()
    expect(screen.getByLabelText('Details (optional)')).toHaveAttribute('maxlength', '1000')
  })
})
