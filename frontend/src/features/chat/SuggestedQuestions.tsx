import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { en } from '@/i18n/en'
import { localFAQ } from '@/lib/api'

export const SUGGESTED_QUESTION_KEYS = ['qWhatIsNct', 'qCurrentEb', 'qProjects', 'qEvents'] as const

/** English strings, kept for tests and callers that need static values. */
export const SUGGESTED_QUESTIONS = SUGGESTED_QUESTION_KEYS.map((key) => en[key])

const DEMO_QUESTION_KEYS = ['demoAbout', 'demoJoining', 'demoProjects', 'demoActivities'] as const

type Props = { onPick: (question: string) => void }

export function SuggestedQuestions({ onPick }: Props) {
  const { t } = useT()
  const questions = localFAQ ? DEMO_QUESTION_KEYS : SUGGESTED_QUESTION_KEYS

  return (
    <div className="flex flex-wrap justify-center gap-2">
      <h3 className="sr-only">{t('suggestedHeading')}</h3>
      {questions.map((key) => {
        const question = t(key)
        return (
          <Button
            key={key}
            type="button"
            variant="outline"
            size="sm"
            className="h-auto rounded-full px-4 py-2 text-left whitespace-normal"
            onClick={() => onPick(question)}
          >
            {question}
          </Button>
        )
      })}
    </div>
  )
}
