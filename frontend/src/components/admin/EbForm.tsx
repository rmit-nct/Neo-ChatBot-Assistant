import { Plus, Trash2 } from 'lucide-react'
import type { FormEvent, RefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/i18n'
import type { EbMember, EbTerm } from '@/lib/types'
import { EbDepartmentField, isEbDepartmentValid, normalizeDepartment } from './EbDepartmentField'
import { EmptyState } from './States'

export function isEbFormValid(term: EbTerm): boolean {
  if (!term.term.trim() || !term.effectiveFrom) return false
  return term.members.every(
    (m) => m.fullName.trim() && m.role.trim() && isEbDepartmentValid(m.department),
  )
}

export function sortKey(term: EbTerm): string {
  return JSON.stringify({
    term: term.term.trim(),
    effectiveFrom: term.effectiveFrom,
    members: term.members.map((m) => ({
      fullName: m.fullName.trim(),
      role: m.role.trim(),
      department: normalizeDepartment(m.department),
    })),
  })
}

export function EbForm({
  initial,
  saving,
  onSave,
  onDiscard,
}: {
  initial: EbTerm
  /** True while the save mutation is in flight. */
  saving: boolean
  /** Called with the trimmed form value. */
  onSave: (term: EbTerm) => void
  onDiscard?: () => void
}) {
  const { t } = useT()
  const draft = useOutletContext<RefObject<EbTerm | null> | null>()
  const [term, setTerm] = useState<EbTerm>(() => draft?.current ?? initial)
  const [touched, setTouched] = useState(false)

  const dirty = useMemo(() => sortKey(term) !== sortKey(initial), [term, initial])
  const invalid = touched && !isEbFormValid(term)

  useEffect(() => {
    if (draft) draft.current = dirty ? term : null
  }, [draft, dirty, term])

  useEffect(() => {
    if (!dirty) return
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  function updateMember(id: string, patch: Partial<EbMember>) {
    setTerm((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }))
  }

  const pendingFocus = useRef<string | null>(null)

  function addMember() {
    const id = `m-${Date.now()}-${term.members.length}`
    pendingFocus.current = id
    setTerm((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id,
          fullName: '',
          role: '',
          department: '',
        },
      ],
    }))
  }

  function removeMember(id: string) {
    setTerm((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== id),
    }))
  }

  function discard() {
    setTerm(initial)
    setTouched(false)
    onDiscard?.()
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    if (saving || !isEbFormValid(term)) return
    onSave({
      term: term.term.trim(),
      effectiveFrom: term.effectiveFrom,
      members: term.members.map((m) => ({
        ...m,
        fullName: m.fullName.trim(),
        role: m.role.trim(),
        department: normalizeDepartment(m.department),
      })),
    })
  }

  const canSubmit = dirty && isEbFormValid(term) && !saving

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={saving}>
      <fieldset disabled={saving} className="min-w-0 space-y-6" aria-label={t('currentEb')}>
        <div className="grid gap-4 sm:flex sm:flex-wrap">
          <div className="space-y-2">
            <Label htmlFor="eb-term">{t('term')}</Label>
            <Input
              id="eb-term"
              name="term"
              autoComplete="off"
              value={term.term}
              placeholder={t('termHint')}
              onChange={(e) => setTerm((prev) => ({ ...prev, term: e.target.value }))}
              onBlur={() => setTouched(true)}
              className="h-11 w-full sm:w-48"
              aria-invalid={touched && !term.term.trim()}
              aria-required="true"
              aria-describedby={invalid ? 'eb-error' : undefined}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="eb-date">{t('takesEffect')}</Label>
            <Input
              id="eb-date"
              name="effectiveFrom"
              autoComplete="off"
              type="date"
              value={term.effectiveFrom}
              onChange={(e) => setTerm((prev) => ({ ...prev, effectiveFrom: e.target.value }))}
              onBlur={() => setTouched(true)}
              className="h-11 w-full sm:w-48"
              aria-invalid={touched && !term.effectiveFrom}
              aria-required="true"
              aria-describedby={invalid ? 'eb-error' : undefined}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card">
          {term.members.length === 0 ? (
            <EmptyState
              message={t('noMembers')}
              action={
                <Button type="button" className="h-11" onClick={addMember}>
                  <Plus className="size-4" aria-hidden="true" />
                  {t('addMember')}
                </Button>
              }
            />
          ) : (
            <Table className="block md:table md:table-fixed">
              <caption className="sr-only">{t('currentEb')}</caption>
              <TableHeader className="hidden md:table-header-group">
                <TableRow>
                  <TableHead className="text-xs font-semibold">{t('fullName')}</TableHead>
                  <TableHead className="text-xs font-semibold">{t('role')}</TableHead>
                  <TableHead className="w-[47%] text-xs font-semibold">{t('department')}</TableHead>
                  <TableHead className="w-15">
                    <span className="sr-only">{t('remove')}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="block divide-y divide-border md:table-row-group md:divide-y-0">
                {term.members.map((member, index) => {
                  const role = member.role.trim()
                  const duplicate = term.members.some(
                    (other) => other.id !== member.id && other.role.trim() === role,
                  )
                  const context =
                    role && duplicate
                      ? `${role} – ${member.fullName.trim() || index + 1}`
                      : role || t('ebMemberNumber', { number: index + 1 })
                  const missingName = touched && !member.fullName.trim()
                  const missingRole = touched && !member.role.trim()
                  return (
                    <TableRow key={member.id} className="grid gap-2 p-4 md:table-row md:p-0">
                      <TableCell className="block p-0 md:table-cell md:p-2">
                        <span className="mb-1 block text-xs font-medium text-muted-foreground md:hidden">
                          {t('fullName')}
                        </span>
                        <Input
                          name={`member-${member.id}-fullName`}
                          autoComplete="off"
                          ref={(input) => {
                            if (input && pendingFocus.current === member.id) {
                              pendingFocus.current = null
                              input.focus()
                            }
                          }}
                          value={member.fullName}
                          onChange={(e) => updateMember(member.id, { fullName: e.target.value })}
                          onBlur={() => setTouched(true)}
                          className="h-11 min-w-32"
                          aria-label={`${t('fullName')} ${context}`}
                          aria-required="true"
                          aria-describedby={
                            missingName ? `eb-${member.id}-fullName-error` : undefined
                          }
                          aria-invalid={missingName}
                        />
                        {missingName && (
                          <p
                            className="mt-1 whitespace-normal text-sm text-destructive-text"
                            id={`eb-${member.id}-fullName-error`}
                          >
                            {t('ebNameRequired')}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="block p-0 md:table-cell md:p-2">
                        <span className="mb-1 block text-xs font-medium text-muted-foreground md:hidden">
                          {t('role')}
                        </span>
                        <Textarea
                          rows={1}
                          name={`member-${member.id}-role`}
                          autoComplete="off"
                          value={member.role}
                          onChange={(e) => updateMember(member.id, { role: e.target.value })}
                          onBlur={() => setTouched(true)}
                          className="block min-h-11 min-w-32 field-sizing-content resize-y py-2.5 whitespace-pre-wrap"
                          aria-label={`${t('role')} ${context}`}
                          aria-required="true"
                          aria-describedby={missingRole ? `eb-${member.id}-role-error` : undefined}
                          aria-invalid={missingRole}
                        />
                        {missingRole && (
                          <p
                            className="mt-1 whitespace-normal text-sm text-destructive-text"
                            id={`eb-${member.id}-role-error`}
                          >
                            {t('ebRoleRequired')}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="block min-w-0 p-0 md:table-cell md:p-2">
                        <EbDepartmentField
                          member={member}
                          context={context}
                          touched={touched}
                          onChange={(department) => updateMember(member.id, { department })}
                          onBlur={() => setTouched(true)}
                        />
                      </TableCell>
                      <TableCell className="flex justify-end p-0 md:table-cell md:p-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-11 text-destructive-text hover:text-destructive-text"
                          aria-label={`${t('remove')}: ${context}`}
                          onClick={() => removeMember(member.id)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>

        <Button type="button" variant="outline" className="h-11" onClick={addMember}>
          <Plus className="size-4" aria-hidden="true" />
          {t('addMember')}
        </Button>

        {invalid && (
          <p className="text-sm text-destructive-text" role="alert" id="eb-error">
            {t('requiredFieldsMissing')}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {dirty ? '' : t('nothingChanged')}
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={discard}
              disabled={!dirty || saving}
            >
              {t('discardChanges')}
            </Button>
            <Button type="submit" className="h-11" disabled={!canSubmit}>
              {saving ? t('saving') : t('saveAndReindex')}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  )
}
