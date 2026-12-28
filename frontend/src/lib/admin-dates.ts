import type { Lang } from '@/i18n'

// Dashboard and mock API keys use the same calendar day as the admin's browser.
export function localDay(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

// Calendar days belong to the day reported by the API. Timestamps use local time.
function dateFormats(locale: string, options: Intl.DateTimeFormatOptions) {
  return {
    full: new Intl.DateTimeFormat(locale, { ...options, year: 'numeric' }),
    axis: new Intl.DateTimeFormat(locale, options),
  }
}

const dates = {
  en: dateFormats('en-GB', { day: 'numeric', month: 'short' }),
  vi: dateFormats('vi-VN', { day: '2-digit', month: '2-digit' }),
}

export function formatDate(iso: string, lang: Lang, style: 'full' | 'axis' = 'full'): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso)
  return Number.isNaN(date.getTime()) ? '—' : dates[lang][style].format(date)
}
