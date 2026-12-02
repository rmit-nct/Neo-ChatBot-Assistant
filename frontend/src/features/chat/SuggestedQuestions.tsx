import { Button } from '@/components/ui/button'

export const SUGGESTED_QUESTIONS = [
  'What is NCT?',
  'Who is on the current EB?',
  'What projects has NCT built?',
  'What events does the club run?',
]

type Props = { onPick: (question: string) => void }

export function SuggestedQuestions({ onPick }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {SUGGESTED_QUESTIONS.map((q) => (
        <Button key={q} variant="outline" size="sm" onClick={() => onPick(q)}>
          {q}
        </Button>
      ))}
    </div>
  )
}
