import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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

const department = (role: string) =>
  screen.getByRole('button', { name: (name) => name.startsWith(`Department ${role} `) })
async function choose(user: ReturnType<typeof userEvent.setup>, role: string, name: string) {
  await user.click(department(role))
  if (name === 'Software' || name === 'Hardware') {
    await user.click(screen.getByRole('menuitem', { name: 'Technology' }))
  }
  // jsdom has no layout for Radix's pointer path between the two menus.
  fireEvent.click(await screen.findByRole('menuitem', { name }))
}

describe('current EB form', () => {
  beforeEach(() => {
    setMockLatency(0)
    resetMockData()
  })

  it('focuses the added name and describes missing fields without generated IDs', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    const name = screen.getByRole('textbox', { name: 'Full name Member 9' })
    expect(name).toHaveFocus()
    await user.tab()
    expect(name).toHaveAccessibleDescription('Enter a full name.')
    expect(screen.getByRole('textbox', { name: 'Role Member 9' })).toHaveFocus()
    expect(department('Member 9')).toHaveAccessibleDescription('Choose a department.')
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

  it('lists the four departments separately from the Executive Board and loads the sample roster', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    await user.click(department('President'))
    const menu = within(screen.getByRole('menu'))
    expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Financial',
      'Technology',
      'Human Resources',
      'Marketing',
      'Executive Board',
    ])
    expect(menu.getByRole('separator')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    const roster = [
      ['Lam Vi Tin', 'President', 'Executive Board'],
      ['Huynh Tran Mai Kim', 'Liaison Vice President - Head of Human Resources', 'Human Resources'],
      [
        'Dao Tien Dung',
        'Technical Vice President - Head of Technology',
        'Technology (Software & Hardware)',
      ],
      ['Truong Tan Quang', 'Chief Financial Officer', 'Financial'],
      ['Cao Phuong Linh', 'Head of Marcom', 'Marketing'],
      ['Tran Duy Khanh', 'Learning and Development Manager', 'Human Resources'],
      ['Huynh Tan Phuc', 'Technology Manager', 'Technology (Software)'],
      ['Pham Minh Dat', 'Technology Manager', 'Technology (Software)'],
    ]
    const memberRows = screen.getAllByRole('row').slice(1)
    expect(memberRows).toHaveLength(roster.length)
    roster.forEach(([name, role, assignment], index) => {
      const row = within(memberRows[index])
      expect(row.getByRole('textbox', { name: /^Full name/ })).toHaveValue(name)
      expect(row.getByRole('textbox', { name: /^Role/ })).toHaveValue(role)
      const button = row.getByRole('button', { name: /^Department/ })
      expect(button).toHaveTextContent(assignment)
      expect(button.getAttribute('aria-describedby')).toBeNull()
      expect(button).toHaveAccessibleName(
        `Department ${role}${role === 'Technology Manager' ? ` – ${name}` : ''} ${assignment}`,
      )
    })
    expect(department('Technology Manager – Pham Minh Dat')).toHaveTextContent(
      'Technology (Software)',
    )
  })

  it.each([
    ['Marcom', 'Marketing'],
    ['MarCom', 'Marketing'],
    ['Marketing Communications', 'Marketing'],
    ['Human', 'Human Resources'],
  ])('normalizes %s without marking the roster as edited', async (alias, expected) => {
    const user = userEvent.setup()
    const term = await mockApi.getEbTerm()
    term.members[4].department = alias
    await mockApi.saveEbTerm(term)
    await renderLoaded()
    expect(department('Head of Marcom')).toHaveTextContent(expected)
    const save = screen.getByRole('button', { name: 'Save and re-index' })
    expect(save).toBeDisabled()
    await choose(user, 'President', 'Marketing')
    await user.click(save)
    await screen.findByText('Nothing changed yet.')
    expect((await mockApi.getEbTerm()).members[4].department).toBe(expected)
  })

  it('previews Technology on hover and changes the department only after selection', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    const save = screen.getByRole('button', { name: 'Save and re-index' })
    const select = department('President')
    await user.click(select)
    expect(screen.queryByRole('menuitem', { name: 'Software' })).not.toBeInTheDocument()
    await user.hover(screen.getByRole('menuitem', { name: 'Technology' }))
    expect(await screen.findByRole('menuitem', { name: 'Software' })).toBeVisible()
    expect(select).toHaveTextContent('Executive Board')
    expect(save).toBeDisabled()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Hardware' }))
    expect(department('President')).toHaveTextContent('Technology (Hardware)')
    expect(save).toBeEnabled()
    await choose(user, 'President', 'Marketing')
    expect(select).toHaveTextContent(/^Marketing$/)
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(select).toHaveTextContent('Executive Board')
    expect(save).toBeDisabled()
  })

  it('opens the Technology submenu by keyboard and allows cancelling it', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    const select = department('President')
    select.focus()
    await user.keyboard('{ArrowDown}{Home}{ArrowDown}{ArrowRight}')
    expect(await screen.findByRole('menuitem', { name: 'Software' })).toHaveFocus()
    const menus = screen.getAllByRole('menu')
    expect(menus).toHaveLength(2)
    for (const menu of menus) {
      expect(menu).toHaveClass('max-w-[calc(50vw-1.5rem)]', 'overflow-y-auto')
    }
    await user.keyboard('{ArrowLeft}{Escape}')
    expect(select).toHaveTextContent('Executive Board')
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
  })

  it('round-trips independent Technology choices and a department change through the existing field', async () => {
    const user = userEvent.setup()
    const view = await renderLoaded()
    await choose(user, 'President', 'Software')
    await choose(user, 'Liaison Vice President - Head of Human Resources', 'Hardware')
    await choose(user, 'Technical Vice President - Head of Technology', 'Human Resources')
    await user.click(screen.getByRole('button', { name: 'Save and re-index' }))
    await screen.findByText('Nothing changed yet.')
    const saved = await mockApi.getEbTerm()
    expect(saved.members.map((m) => m.department)).toEqual([
      'Technology (Software)',
      'Technology (Hardware)',
      'Human Resources',
      'Financial',
      'Marketing',
      'Human Resources',
      'Technology (Software)',
      'Technology (Software)',
    ])
    view.unmount()
    await renderLoaded()
    expect(department('President')).toHaveTextContent('Technology (Software)')
    expect(department('Liaison Vice President - Head of Human Resources')).toHaveTextContent(
      'Technology (Hardware)',
    )
    expect(department('Technical Vice President - Head of Technology')).toHaveTextContent(
      'Human Resources',
    )
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('asks for corrections to legacy data without guessing a department or specialization', async () => {
    const user = userEvent.setup()
    const term = await mockApi.getEbTerm()
    term.members[0].department = 'Unknown team'
    term.members[1].department = 'Technology'
    await mockApi.saveEbTerm(term)
    await renderLoaded()
    expect(department('President')).toHaveTextContent('Choose a department')
    expect(department('President')).toHaveAccessibleDescription(/Unknown team/)
    expect(department('Liaison Vice President - Head of Human Resources')).toHaveTextContent(
      'Technology',
    )
    const save = screen.getByRole('button', { name: 'Save and re-index' })
    await choose(user, 'President', 'Human Resources')
    expect(save).toBeDisabled()
    await choose(user, 'Liaison Vice President - Head of Human Resources', 'Software')
    expect(save).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(department('President')).toHaveAccessibleDescription(/Unknown team/)
    expect(
      department('Liaison Vice President - Head of Human Resources'),
    ).toHaveAccessibleDescription(/Choose Software or Hardware/)
  })

  it('keeps a new member unassigned until selected and preserves choices across languages', async () => {
    const user = userEvent.setup()
    await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    const rows = screen.getAllByRole('row')
    const member = within(rows[rows.length - 1])
    await user.type(member.getByRole('textbox', { name: /^Full name/ }), 'An')
    await user.type(member.getByRole('textbox', { name: /^Role/ }), 'Lead')
    expect(department('Lead')).toHaveTextContent('Choose a department')
    expect(screen.getByRole('button', { name: 'Save and re-index' })).toBeDisabled()
    await choose(user, 'Lead', 'Hardware')
    await user.click(screen.getByRole('button', { name: 'VI' }))
    const trigger = member.getByRole('button', { name: 'Ban Lead Technology (Phần cứng)' })
    expect(trigger).toHaveTextContent('Technology (Phần cứng)')
    await user.click(trigger)
    await user.click(screen.getByRole('menuitem', { name: 'Technology' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Phần mềm' }))
    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(department('Lead')).toHaveTextContent('Technology (Software)')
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
