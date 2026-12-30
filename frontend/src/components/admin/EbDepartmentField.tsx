import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { DropdownMenu as Menu } from 'radix-ui'
import { useId } from 'react'
import { useT } from '@/i18n'
import type { EbMember } from '@/lib/types'
import { cn } from '@/lib/utils'

const departments = ['Financial', 'Technology', 'Human Resources', 'Marketing']

const board = 'Executive Board'

// Leave room for the second menu and the roster's inset on compact screens.
const menuClass =
  'z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[calc(50vw-1.5rem)] overflow-y-auto overscroll-contain rounded-lg border bg-popover p-1 wrap-anywhere text-popover-foreground shadow-lg'
const itemClass =
  'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-[state=open]:bg-accent'

export function normalizeDepartment(raw: string) {
  const value = raw.trim()
  switch (value.toLowerCase()) {
    case 'marcom':
    case 'marketing communications':
      return 'Marketing'
    case 'human':
      return 'Human Resources'
    default:
      return value
  }
}

// The EB contract has one department string. Keep its values independent of the UI language.
const specializations = [
  { value: 'Technology (Software)', label: 'software' },
  { value: 'Technology (Hardware)', label: 'hardware' },
  { value: 'Technology (Software & Hardware)', label: 'bothTeams' },
] as const

function readDepartment(raw: string) {
  const value = normalizeDepartment(raw)
  const specialization = specializations.find((option) => option.value === value)
  const department = specialization
    ? 'Technology'
    : [board, ...departments].find((name) => name === value)
  return { department, specialization }
}

export function isEbDepartmentValid(value: string) {
  const { department, specialization } = readDepartment(value)
  return department === 'Technology' ? !!specialization : !!department
}

export function EbDepartmentField({
  member,
  context,
  touched,
  onChange,
  onBlur,
}: {
  context: string
  member: EbMember
  touched: boolean
  onChange: (value: string) => void
  onBlur: () => void
}) {
  const { t } = useT()
  const id = useId()
  const { department, specialization } = readDepartment(member.department)
  const previous = !department && member.department.trim()
  const needsChoice = department === 'Technology' && !specialization

  return (
    <div className="space-y-1.5 whitespace-normal">
      <span id={id} className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only">
        {t('department')} <span className="sr-only">{context}</span>
      </span>
      <Menu.Root>
        <Menu.Trigger
          type="button"
          aria-labelledby={`${id} ${id}-value`}
          aria-invalid={needsChoice || (!department && (touched || !!previous))}
          aria-describedby={
            !department && (previous || touched)
              ? `${id}-error`
              : needsChoice
                ? `${id}-choice`
                : undefined
          }
          onBlur={onBlur}
          className="flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-1 rounded-md border border-input bg-card pr-2.5 pl-3 text-left text-sm text-foreground shadow-xs hover:border-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
        >
          <span id={`${id}-value`} className="wrap-anywhere">
            {specialization
              ? `Technology (${t(specialization.label)})`
              : department === board
                ? t('executiveBoard')
                : (department ?? t('chooseDepartment'))}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            align="start"
            sideOffset={4}
            collisionPadding={6}
            className={cn(menuClass, 'w-44')}
          >
            {departments.map((name) =>
              name === 'Technology' ? (
                <Menu.Sub key={name}>
                  <Menu.SubTrigger className={itemClass}>
                    {name}
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Menu.SubTrigger>
                  <Menu.Portal>
                    <Menu.SubContent
                      sideOffset={2}
                      collisionPadding={6}
                      className={cn(menuClass, 'w-36')}
                    >
                      {specializations.map(({ value, label }) => (
                        <Menu.Item
                          key={value}
                          className={itemClass}
                          onSelect={() => onChange(value)}
                        >
                          {t(label)}
                          {specialization?.value === value && (
                            <Check aria-hidden="true" className="size-4" />
                          )}
                        </Menu.Item>
                      ))}
                    </Menu.SubContent>
                  </Menu.Portal>
                </Menu.Sub>
              ) : (
                <Menu.Item key={name} className={itemClass} onSelect={() => onChange(name)}>
                  {name}
                  {department === name && <Check aria-hidden="true" className="size-4" />}
                </Menu.Item>
              ),
            )}
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item className={itemClass} onSelect={() => onChange(board)}>
              {t('executiveBoard')}
              {department === board && <Check aria-hidden="true" className="size-4" />}
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      {!department && (previous || touched) && (
        <p id={`${id}-error`} className="text-sm break-words text-destructive-text">
          {previous ? t('replaceDepartment', { value: previous }) : t('ebDepartmentRequired')}
        </p>
      )}
      {needsChoice && (
        <p id={`${id}-choice`} className="text-sm text-muted-foreground" aria-live="polite">
          {t('chooseSpecialization')}
        </p>
      )}
    </div>
  )
}
