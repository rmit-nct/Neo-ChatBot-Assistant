import { useTheme } from 'next-themes'
import { SiteBackground } from '@/components/SiteBackground'

import './AdminInteractions.css'

export function AdminBackdrop() {
  const { resolvedTheme } = useTheme()
  return (
    <>
      <meta
        name="theme-color"
        content={resolvedTheme === 'dark' ? 'hsl(244.3 24.1% 11.4%)' : 'hsl(210 62.5% 96.9%)'}
      />
      <SiteBackground />
    </>
  )
}
