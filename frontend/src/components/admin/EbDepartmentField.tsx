import { Check, ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { useT } from '@/i18n'
import type { EbMember } from '@/lib/types'
import { cn } from '@/lib/utils'

const marketing = 'Marketing Communications'
const departments = ['Technology', 'Human', marketing]

export function normalizeDepartment(raw: string) {
  const value = raw.trim()
  return value.toLowerCase() === 'marcom' ? marketing : value
}

// The EB contract has one department string. Keep its values independent of the UI language.
const specializations = [
  { value: 'Technology (Software)', label: 'software' },
  { value: 'Technology (Hardware)', label: 'hardware' },
] as const

function readDepartment(raw: string) {
  const value = normalizeDepartment(raw)
  const specialization = specializations.find((option) => option.value === value)
  const department = specialization ? 'Technology' : departments.find((name) => name === value)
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
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className={cn('min-w-0 flex-1', department === 'Technology' && 'md:max-w-[160px]')}>
          <label
            htmlFor={id}
            className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only"
          >
            {t('department')} <span className="sr-only">{context}</span>
          </label>
          <div className="relative">
            <select
              id={id}
              name={`member-${member.id}-department`}
              autoComplete="off"
              required
              value={department ?? ''}
              onChange={(event) => onChange(event.target.value)}
              onBlur={onBlur}
              aria-invalid={!department && (touched || !!previous)}
              aria-describedby={!department && (previous || touched) ? `${id}-error` : undefined}
              className="h-11 w-full min-w-0 cursor-pointer touch-manipulation appearance-none rounded-md border border-input bg-card pr-7 pl-3 text-sm text-foreground shadow-xs hover:border-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
            >
              <option value="" disabled hidden>
                {t('chooseDepartment')}
              </option>
              {departments.map((name) => (
                <option key={name} value={name} translate="no">
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </div>
        {department === 'Technology' && (
          <fieldset
            className="min-w-0 md:w-54 md:max-w-[60%]"
            aria-describedby={needsChoice ? `${id}-choice` : undefined}
          >
            <legend className="mb-1 text-xs font-medium text-muted-foreground md:sr-only">
              {t('specialization')} <span className="sr-only">{context}</span>
            </legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-input bg-card p-0.5">
              {specializations.map(({ value, label }) => (
                <label
                  key={value}
                  className="flex min-h-9.5 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground has-checked:bg-nct-navy has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring md:text-[13px] xl:text-sm"
                >
                  <input
                    type="radio"
                    autoComplete="off"
                    className="sr-only"
                    name={`member-${member.id}-specialization`}
                    value={value}
                    checked={specialization?.value === value}
                    required
                    onChange={() => onChange(value)}
                    onBlur={onBlur}
                  />
                  {specialization?.value === value && (
                    <Check aria-hidden="true" className="size-3.5 shrink-0 text-nct-amber" />
                  )}
                  {t(label)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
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
