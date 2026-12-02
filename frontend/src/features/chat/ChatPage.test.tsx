import { render, screen } from '@testing-library/react'

import { ChatPage } from './ChatPage'
import { SUGGESTED_QUESTIONS } from './SuggestedQuestions'

describe('ChatPage', () => {
  it('shows the title and suggested questions', () => {
    render(<ChatPage />)
    expect(screen.getByRole('heading', { name: /NEO Chat-Bot Assistant/i })).toBeInTheDocument()
    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole('button', { name: q })).toBeInTheDocument()
    }
  })
})
