import type { Dict } from '@/i18n/en'
import type { DocCategory } from '@/lib/types'

/** Label key for each document category, shared by every screen. */
export const categoryLabelKeys = {
  about: 'catAbout',
  history: 'catHistory',
  EB: 'catEB',
  departments: 'catDepartments',
  projects: 'catProjects',
  events: 'catEvents',
  joining: 'catJoining',
} as const satisfies Record<DocCategory, keyof Dict>
