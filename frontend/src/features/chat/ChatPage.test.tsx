import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'next-themes'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return { ...actual, sendQuestion: vi.fn(), sendFeedback: vi.fn() }
})

import { I18nProvider } from '@/i18n'
import { sendFeedback, sendQuestion } from '@/lib/api'
import { ChatPage } from './ChatPage'
import { SUGGESTED_QUESTIONS } from './SuggestedQuestions'

function renderPage() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <I18nProvider>
        <MemoryRouter>
          <ChatPage />
        </MemoryRouter>
      </I18nProvider>
    </ThemeProvider>,
  )
}

describe('ChatPage', () => {
  beforeEach(() => {
    vi.mocked(sendQuestion).mockReset()
    vi.mocked(sendFeedback).mockReset()
  })

  it('shows the title and suggested questions', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: /NEO Chat-Bot Assistant/i })).toBeInTheDocument()
    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole('button', { name: q })).toBeInTheDocument()
    }
  })

  it('sends a question and shows the answer with sources', async () => {
    const user = userEvent.setup()
    vi.mocked(sendQuestion).mockResolvedValue({
      answer: 'NCT is a technology club.',
      citations: [{ document_id: 'about', title: 'About NCT' }],
    })
    renderPage()

    await user.type(screen.getByPlaceholderText('Type your question…'), 'What is NCT?')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('NCT is a technology club.')).toBeInTheDocument()
    expect(screen.getByText('About NCT')).toBeInTheDocument()
    expect(sendQuestion).toHaveBeenCalledWith('What is NCT?', [])
  })

  it('reports an answer through the flag dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(sendQuestion).mockResolvedValue({ answer: 'NCT is a club.', citations: [] })
    vi.mocked(sendFeedback).mockResolvedValue(undefined)
    renderPage()

    await user.type(screen.getByPlaceholderText('Type your question…'), 'What is NCT?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('NCT is a club.')

    await user.click(screen.getByRole('button', { name: 'Flag this answer' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Details (optional)'), 'Out of date')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    await waitFor(() =>
      expect(sendFeedback).toHaveBeenCalledWith({
        question: 'What is NCT?',
        answer: 'NCT is a club.',
        helpful: null,
        flagged: true,
        comment: 'The answer is wrong: Out of date',
      }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the thumbs rating one click and does not open a dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(sendQuestion).mockResolvedValue({ answer: 'NCT is a club.', citations: [] })
    vi.mocked(sendFeedback).mockResolvedValue(undefined)
    renderPage()

    await user.type(screen.getByPlaceholderText('Type your question…'), 'What is NCT?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('NCT is a club.')

    await user.click(screen.getByRole('button', { name: 'Helpful' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(sendFeedback).toHaveBeenCalledWith({
        question: 'What is NCT?',
        answer: 'NCT is a club.',
        helpful: true,
        flagged: false,
        comment: null,
      }),
    )
  })
})
