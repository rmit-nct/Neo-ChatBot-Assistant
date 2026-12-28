import { Plus, Trash2 } from 'lucide-react'
import type { FormEvent, RefObject } from 'react'
import { useEffect, useMemo, useState } from 'react'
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
import { useT } from '@/i18n'
import type { EbMember, EbTerm } from '@/lib/types'
import { EmptyState } from './States'

export function isEbFormValid(term: EbTerm): boolean {
  if (!term.term.trim() || !term.effectiveFrom) return false
  return term.members.every((m) => m.fullName.trim() && m.role.trim() && m.department.trim())
}

export function sortKey(term: EbTerm): string {
  return JSON.stringify({
    term: term.term.trim(),
    effectiveFrom: term.effectiveFrom,
    members: term.members.map((m) => ({
      fullName: m.fullName.trim(),
      role: m.role.trim(),
      department: m.department.trim(),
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

  function addMember() {
    setTerm((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id: `m-${Date.now()}-${prev.members.length}`,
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
    if (!isEbFormValid(term)) return
    onSave({
      term: term.term.trim(),
      effectiveFrom: term.effectiveFrom,
      members: term.members.map((m) => ({
        ...m,
        fullName: m.fullName.trim(),
        role: m.role.trim(),
        department: m.department.trim(),
      })),
    })
  }

  const canSubmit = dirty && isEbFormValid(term) && !saving

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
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
          <Table className="block md:table">
            <caption className="sr-only">{t('currentEb')}</caption>
            <TableHeader className="hidden md:table-header-group">
              <TableRow>
                <TableHead className="text-xs font-semibold">{t('fullName')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('role')}</TableHead>
                <TableHead className="text-xs font-semibold">{t('department')}</TableHead>
                <TableHead>
                  <span className="sr-only">{t('remove')}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="block divide-y divide-border md:table-row-group md:divide-y-0">
              {term.members.map((member) => (
                <TableRow key={member.id} className="grid gap-2 p-4 md:table-row md:p-0">
                  <TableCell className="block p-0 md:table-cell md:p-2">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground md:hidden">
                      {t('fullName')}
                    </span>
                    <Input
                      name={`member-${member.id}-fullName`}
                      autoComplete="off"
                      value={member.fullName}
                      onChange={(e) => updateMember(member.id, { fullName: e.target.value })}
                      onBlur={() => setTouched(true)}
                      className="h-11 min-w-32"
                      aria-label={`${t('fullName')} ${member.role || member.id}`}
                      aria-required="true"
                      aria-describedby={invalid ? 'eb-error' : undefined}
                      aria-invalid={touched && !member.fullName.trim()}
                    />
                  </TableCell>
                  <TableCell className="block p-0 md:table-cell md:p-2">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground md:hidden">
                      {t('role')}
                    </span>
                    <Input
                      name={`member-${member.id}-role`}
                      autoComplete="off"
                      value={member.role}
                      onChange={(e) => updateMember(member.id, { role: e.target.value })}
                      onBlur={() => setTouched(true)}
                      className="h-11 min-w-32"
                      aria-label={`${t('role')} ${member.role || member.id}`}
                      aria-required="true"
                      aria-describedby={invalid ? 'eb-error' : undefined}
                      aria-invalid={touched && !member.role.trim()}
                    />
                  </TableCell>
                  <TableCell className="block p-0 md:table-cell md:p-2">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground md:hidden">
                      {t('department')}
                    </span>
                    <Input
                      name={`member-${member.id}-department`}
                      autoComplete="off"
                      value={member.department}
                      onChange={(e) =>
                        updateMember(member.id, {
                          department: e.target.value,
                        })
                      }
                      onBlur={() => setTouched(true)}
                      className="h-11 min-w-32"
                      aria-label={`${t('department')} ${member.role || member.id}`}
                      aria-required="true"
                      aria-describedby={invalid ? 'eb-error' : undefined}
                      aria-invalid={touched && !member.department.trim()}
                    />
                  </TableCell>
                  <TableCell className="flex justify-end p-0 md:table-cell md:p-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 text-destructive-text hover:text-destructive-text"
                      aria-label={`${t('remove')}: ${member.role || member.id}`}
                      onClick={() => removeMember(member.id)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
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
    </form>
  )
}
