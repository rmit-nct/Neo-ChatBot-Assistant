import type { Lang } from '@/i18n'
import { useT } from '@/i18n'

import { SegmentedControl } from './SegmentedControl'

export function LanguageSwitch({ className }: { className?: string }) {
  const { lang, setLang, t } = useT()
  return (
    <SegmentedControl<Lang>
      label={t('language')}
      value={lang}
      onChange={setLang}
      className={className}
      options={[
        { value: 'en', label: 'EN' },
        { value: 'vi', label: 'VI' },
      ]}
    />
  )
}
