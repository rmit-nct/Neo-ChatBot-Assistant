import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useT } from '@/i18n'

import { SegmentedControl } from './SegmentedControl'

type ThemeValue = 'light' | 'dark' | 'system'

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const { t } = useT()
  return (
    <SegmentedControl<ThemeValue>
      label={t('theme')}
      value={(theme as ThemeValue | undefined) ?? 'system'}
      onChange={setTheme}
      options={[
        {
          value: 'light',
          label: <Sun className="size-4" aria-hidden="true" />,
          ariaLabel: t('light'),
          tooltip: t('light'),
        },
        {
          value: 'dark',
          label: <Moon className="size-4" aria-hidden="true" />,
          ariaLabel: t('dark'),
          tooltip: t('dark'),
        },
        {
          value: 'system',
          label: <Monitor className="size-4" aria-hidden="true" />,
          ariaLabel: t('system'),
          tooltip: t('system'),
        },
      ]}
    />
  )
}
