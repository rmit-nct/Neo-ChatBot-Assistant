import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminShell } from '@/components/admin/AdminShell'

vi.mock('@/lib/supabase', () => ({
  USE_MOCK: true,
  env: {},
  supabase: { auth: {} },
}))

import { mockApi, resetMockData, setMockLatency } from '@/lib/mock-api'
import { EbPage } from '@/pages/admin/EbPage'
import { renderWithProviders } from '@/test/utils'

async function renderLoaded() {
  const view = renderWithProviders(<EbPage />)
  await waitFor(() => expect(screen.getByLabelText('Term')).toHaveValue('2026-2027'))
  return view
}

const department = (role: string) => screen.getByRole('combobox', { name: `Department ${role}` })
const specialization = (role: string) =>
  within(screen.getByRole('group', { name: `Specialization ${role}` }))

describe('current EB form', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('focuses the added name and describes missing fields without generated IDs', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    const name = screen.getByRole('textbox', { name: 'Full name Member 6' })
    expect(name).toHaveFocus()
    await user.tab()
    expect(name).toHaveAccessibleDescription('Enter a full name.')
    expect(screen.getByRole('textbox', { name: 'Role Member 6' })).toHaveFocus()
    expect(department('Member 6')).toHaveAccessibleDescription('Choose a department.')
  })

  it('locks the roster until a changed term finishes saving', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    let finish = () => {}
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    vi.spyOn(mockApi, 'saveEbTerm').mockImplementationOnce(async (value) => {
      await pending
      return value
    })
    const term = screen.getByLabelText('Term')
    await user.clear(term)
    await user.type(term, '2027-2028')
    await user.click(screen.getByRole('button', { name: 'Save and re-index' }))
    expect(term).toBeDisabled()
    expect(department('President')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add member' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove: President' })).toBeDisabled()
    finish()
    await waitFor(() => expect(screen.getByLabelText('Term')).toBeEnabled())
    expect(screen.getByLabelText('Term')).toHaveValue('2027-2028')
  })

  it('offers only the three club departments and preselects the mock roster', async () => {
    await renderLoaded()
    expect(screen.getByRole('textbox', { name: 'Full name President' })).toHaveValue('Tin Lam')
    expect(screen.getByRole('textbox', { name: 'Role President' })).toBeEnabled()
    const options = within(department('President')).getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Technology',
      'Human',
      'Marketing Communications',
    ])
    expect(department('President')).toHaveValue('Human')
    expect(department('Secretary')).toHaveValue('Marketing Communications')
    expect(department('Vice President')).toHaveValue('Technology')
    expect(specialization('Vice President').getByRole('radio', { name: 'Software' })).toBeChecked()
    expect(specialization('Head of Tech').getByRole('radio', { name: 'Hardware' })).toBeChecked()
    expect(screen.getAllByRole('radio')).toHaveLength(4)
  })

  it.each(['Marcom', 'MarCom'])(
    'expands %s without marking the roster as edited',
    async (alias) => {
      const user = userEvent.setup()
      const term = await mockApi.getEbTerm()
      term.members[2].department = alias
      await mockApi.saveEbTerm(term)
      await renderLoaded()
      expect(department('Secretary')).toHaveDisplayValue('Marketing Communications')
      const save = screen.getByRole('button', { name: 'Save and re-index' })
      expect(save).toBeDisabled()
      await user.selectOptions(department('President'), 'Marketing Communications')
      await user.click(save)
      await screen.findByText('Nothing changed yet.')
      expect((await mockApi.getEbTerm()).members[2].department).toBe('Marketing Communications')
    },
  )

  it('requires a Technology choice, clears it on department change and discards both edits', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    const save = screen.getByRole('button', { name: 'Save and re-index' })
    const select = department('President')
    await user.selectOptions(select, 'Technology')
    expect(save).toBeDisabled()
    const group = specialization('President')
    expect(group.getByRole('radio', { name: 'Software' })).not.toBeChecked()
    await user.tab()
    expect(group.getByRole('radio', { name: 'Software' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(group.getByRole('radio', { name: 'Hardware' })).toBeChecked()
    expect(save).toBeEnabled()
    await user.selectOptions(select, 'Marketing Communications')
    expect(
      screen.queryByRole('group', { name: 'Specialization President' }),
    ).not.toBeInTheDocument()
    expect(save).toBeEnabled()
    await user.selectOptions(select, 'Technology')
    expect(specialization('President').getByRole('radio', { name: 'Hardware' })).not.toBeChecked()
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(select).toHaveValue('Human')
    expect(save).toBeDisabled()
  })

  it('round-trips independent Technology choices and a department change through the existing field', async () => {
    const user = userEvent.setup()
    const view = await renderLoaded()
    await user.selectOptions(department('President'), 'Technology')
    await user.click(specialization('President').getByRole('radio', { name: 'Software' }))
    await user.click(specialization('Vice President').getByRole('radio', { name: 'Hardware' }))
    await user.selectOptions(department('Head of Tech'), 'Human')
    await user.click(screen.getByRole('button', { name: 'Save and re-index' }))
    await screen.findByText('Nothing changed yet.')
    const saved = await mockApi.getEbTerm()
    expect(saved.members.map((m) => m.department)).toEqual([
      'Technology (Software)',
      'Technology (Hardware)',
      'Marketing Communications',
      'Human',
      'Human',
    ])
    view.unmount()
    await renderLoaded()
    expect(specialization('President').getByRole('radio', { name: 'Software' })).toBeChecked()
    expect(specialization('Vice President').getByRole('radio', { name: 'Hardware' })).toBeChecked()
    expect(department('Head of Tech')).toHaveValue('Human')
    expect(screen.getAllByRole('radio')).toHaveLength(4)
  })

  it('asks for corrections to legacy data without guessing a department or specialization', async () => {
    const user = userEvent.setup()
    const term = await mockApi.getEbTerm()
    term.members[0].department = 'Executive Board'
    term.members[1].department = 'Technology'
    await mockApi.saveEbTerm(term)
    await renderLoaded()
    expect(department('President')).toHaveValue('')
    expect(department('President')).toHaveAccessibleDescription(/Executive Board/)
    expect(department('Vice President')).toHaveValue('Technology')
    const save = screen.getByRole('button', { name: 'Save and re-index' })
    await user.selectOptions(department('President'), 'Human')
    expect(save).toBeDisabled()
    await user.click(specialization('Vice President').getByRole('radio', { name: 'Software' }))
    expect(save).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(department('President')).toHaveAccessibleDescription(/Executive Board/)
    expect(
      specialization('Vice President').getByRole('radio', { name: 'Software' }),
    ).not.toBeChecked()
  })

  it('keeps a new member unassigned until selected and preserves choices across languages', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    const rows = screen.getAllByRole('row')
    const member = within(rows[rows.length - 1])
    await user.type(member.getByRole('textbox', { name: /^Full name/ }), 'An')
    await user.type(member.getByRole('textbox', { name: /^Role/ }), 'Lead')
    expect(department('Lead')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
    await user.selectOptions(department('Lead'), 'Technology')
    await user.click(specialization('Lead').getByRole('radio', { name: 'Hardware' }))
    await user.click(screen.getByRole('button', { name: 'VI' }))
    expect(member.getByRole('combobox', { name: 'Ban Lead' })).toHaveValue('Technology')
    expect(member.getByRole('radio', { name: 'Phần cứng' })).toBeChecked()
    await user.click(member.getByRole('radio', { name: 'Phần mềm' }))
    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(specialization('Lead').getByRole('radio', { name: 'Software' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeEnabled()
  })

  it('disables save when nothing has changed', async () => {
    await renderLoaded()
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeDisabled()
  })

  it('enables save after an edit and disables it again after discard', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    const term = screen.getByLabelText('Term')
    await user.clear(term)
    await user.type(term, '2027-2028')

    const save = screen.getByRole('button', { name: 'Save and re-index' })
    expect(save).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(term).toHaveValue('2026-2027')
    expect(save).toBeDisabled()
  })

  it('blocks save and explains why when a required field is empty', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    const term = screen.getByLabelText('Term')
    await user.clear(term)
    await user.click(screen.getByRole('button', { name: 'Add member' }))

    expect(screen.getAllByText('Some required fields are empty.').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()

    await user.type(term, '2026-2027')
    // The new, empty member row still keeps the form invalid.
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
  })

  it('removes a member and saves the remaining list', async () => {
    const user = userEvent.setup()
    await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Remove: President' }))

    const save = screen.getByRole('button', { name: 'Save and re-index' })
    expect(save).toBeEnabled()
    await user.click(save)

    await waitFor(() => expect(save).toBeDisabled())
    expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0)
  })

  it('shows the nothing-changed hint on a pristine form', async () => {
    await renderLoaded()
    expect(screen.getByText('Nothing changed yet.')).toBeInTheDocument()
  })

  it('keeps EB edits until the admin confirms navigation', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route element={<AdminShell />}>
          <Route path="/admin/eb" element={<EbPage />} />
          <Route path="/admin/documents" element={<p>Document list</p>} />
        </Route>
      </Routes>,
      { route: '/admin/eb' },
    )
    const term = await screen.findByLabelText('Term')
    await user.type(term, ' draft')
    const documents = screen.getByRole('link', { name: 'Documents' })
    await user.click(documents)
    await user.click(screen.getByText('Keep editing'))
    expect(term).toHaveValue('2026-2027 draft')
    await user.click(documents)
    await user.click(within(screen.getByRole('alertdialog')).getByText('Discard changes'))
    expect(await screen.findByText('Document list')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Current EB' }))
    expect(await screen.findByLabelText('Term')).toHaveValue('2026-2027')
  })
})
