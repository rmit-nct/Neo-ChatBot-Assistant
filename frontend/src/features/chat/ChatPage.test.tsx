import { render, screen } from '@testing-library/react'
import { ThemeProvider } from 'next-themes'
import { MemoryRouter } from 'react-router-dom'

import { I18nProvider } from '@/i18n'
import { ChatPage } from './ChatPage'
import { SUGGESTED_QUESTIONS } from './SuggestedQuestions'

describe('ChatPage', () => {
  it('shows the title and suggested questions', () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="light">
        <I18nProvider>
          <MemoryRouter>
            <ChatPage />
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    )
    expect(screen.getByRole('heading', { name: /NEO Chat-Bot Assistant/i })).toBeInTheDocument()
    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole('button', { name: q })).toBeInTheDocument()
    }
  })
})
