/**
 * src/test/song-production-checklist.render.test.tsx  (v0.11.90)
 *
 * Behaviour lock for `<SongProductionChecklist>`, written BEFORE the
 * C-5 split (row, assignee chip, form and helpers extracted into
 * `src/c/sng/checklist/`) and run unchanged after it — the split must
 * not change what users see or what gets written to the database.
 * Pins:
 *
 *   - the fetch query (table, nested assignee select, song filter, order)
 *   - visibility: non-owner with no rows sees nothing; owner always
 *     sees the section with the intro + "add" call-to-action
 *   - read-only rendering for guests / non-owners (no controls)
 *   - progress line ({done}/{total} + open count)
 *   - add / edit / delete / status-cycle / reorder: exact Supabase
 *     payloads, filters, refetch, optimistic update + revert, errors
 *   - assignee chip: linked profile vs free-text name
 *
 * The Supabase client is a recording fake: every `.from()` chain is
 * captured with its op, payload, `.eq()` filters and `.order()` calls.
 * `t` returns the key, except for the templated strings below, which
 * keep their placeholders so the substitutions are visible.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { SongProductionChecklistItemWithAssignee } from '@/t/database'
import { formatAbsoluteDateIL } from '@/lib/utils'

interface RecordedCall {
  table: string
  op: string
  select?: string
  payload?: unknown
  eqs: [string, unknown][]
  orders: [string, unknown][]
}

const mocks = vi.hoisted(() => ({
  rows: [] as unknown[],
  selectError: null as unknown,
  writeError: {} as Record<string, unknown>,
  calls: [] as RecordedCall[],
  client: null as unknown,
  locale: 'he' as 'he' | 'en',
}))

vi.mock('@/lib/sb/client', () => {
  function from(table: string) {
    const call: RecordedCall = { table, op: '', eqs: [], orders: [] }
    const result = () =>
      call.op === 'select'
        ? { data: JSON.parse(JSON.stringify(mocks.rows)), error: mocks.selectError }
        : { error: mocks.writeError[call.op] ?? null }
    const builder = {
      select: (s: string) => { call.op = 'select'; call.select = s; mocks.calls.push(call); return builder },
      insert: (p: unknown) => { call.op = 'insert'; call.payload = p; mocks.calls.push(call); return builder },
      update: (p: unknown) => { call.op = 'update'; call.payload = p; mocks.calls.push(call); return builder },
      delete: () => { call.op = 'delete'; mocks.calls.push(call); return builder },
      eq: (col: string, val: unknown) => { call.eqs.push([col, val]); return builder },
      order: (col: string, opts: unknown) => { call.orders.push([col, opts]); return builder },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(result()).then(res, rej),
    }
    return builder
  }
  // One stable client — the component keys its fetch callback on it.
  const client = { from }
  return { createClient: () => client }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/songs/s1',
}))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('@/i18n/I18nProvider', () => {
  const templates: Record<string, string> = {
    'checklist.progress': '{done}/{total} done',
    'checklist.open_count': '{n} open',
    'checklist.confirm_delete_named': 'delete {title}?',
    'checklist.due_date_prefix': 'due {date}',
    'checklist.status_change_aria': 'change status {label}',
    'checklist.status_label_aria': 'status {label}',
    'checklist.profile_link_title': 'profile of {name}',
  }
  return {
    useTranslation: () => ({ t: (key: string) => templates[key] ?? key, locale: mocks.locale }),
  }
})

import { SongProductionChecklist } from '@/c/sng/SongProductionChecklist'

const TABLE = 'song_production_checklist'

function row(
  over: Partial<SongProductionChecklistItemWithAssignee>,
): SongProductionChecklistItemWithAssignee {
  return {
    id: 'i1',
    song_id: 's1',
    title: 'מיקס',
    description: null,
    role: null,
    status: 'pending',
    assignee_name: null,
    assignee_profile_id: null,
    due_date: null,
    position: 0,
    notes: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    assignee: null,
    ...over,
  }
}

const ROWS = [
  row({ id: 'a', title: 'הקלטה', status: 'done', position: 0 }),
  row({ id: 'b', title: 'מיקס', status: 'pending', position: 1, created_at: '2026-10-02T00:00:00Z' }),
  row({ id: 'c', title: 'מאסטרינג', status: 'in_progress', position: 2, created_at: '2026-10-03T00:00:00Z' }),
]

const writes = () => mocks.calls.filter((c) => c.op !== 'select')
const selects = () => mocks.calls.filter((c) => c.op === 'select')

function renderOwner() {
  return render(<SongProductionChecklist songId="s1" ownerId="owner" currentUserId="owner" />)
}

async function loaded() {
  await waitFor(() => expect(screen.queryByText('checklist.loading')).toBeNull())
}

describe('<SongProductionChecklist> behaviour lock (C-5)', () => {
  beforeEach(() => {
    mocks.locale = 'he'
    mocks.rows = []
    mocks.selectError = null
    mocks.writeError = {}
    mocks.calls = []
    vi.stubGlobal('confirm', vi.fn(() => true))
  })

  it('fetches the song rows with the nested assignee, ordered by position then created_at', async () => {
    renderOwner()
    await loaded()
    expect(selects()).toHaveLength(1)
    const q = selects()[0]
    expect(q.table).toBe(TABLE)
    expect(q.select?.replace(/\s+/g, ' ').trim()).toBe(
      '*, assignee:profiles!assignee_profile_id( id, username, display_name, avatar_url, city )',
    )
    expect(q.eqs).toEqual([['song_id', 's1']])
    expect(q.orders).toEqual([
      ['position', { ascending: true }],
      ['created_at', { ascending: true }],
    ])
  })

  it('non-owner: shows the loader, then nothing at all when there are no rows', async () => {
    const { container } = render(
      <SongProductionChecklist songId="s1" ownerId="owner" currentUserId="someone" />,
    )
    expect(screen.getByText('checklist.loading')).toBeTruthy()
    await waitFor(() => expect(container.innerHTML).toBe(''))
  })

  it('owner with no rows: heading, intro, add button, no progress line', async () => {
    renderOwner()
    await loaded()
    expect(screen.getByRole('heading', { level: 2, name: 'checklist.heading' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'checklist.heading' })).toBeTruthy()
    expect(screen.getByText('checklist.intro')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'checklist.add_new_aria' }).textContent).toBe('checklist.add_task')
    expect(screen.queryByText(/done$/)).toBeNull()
    expect(screen.getByRole('list').children).toHaveLength(0)
  })

  it('guest: read-only rows with every field, static status badges, no controls', async () => {
    mocks.rows = [
      row({
        id: 'x',
        title: 'עיצוב קאבר',
        description: 'שורה 1\nשורה 2',
        role: 'מעצב/ת גרפי/ת',
        status: 'in_progress',
        assignee_name: 'דנה',
        due_date: '2026-11-05',
        notes: 'הערה פנימית',
      }),
    ]
    render(<SongProductionChecklist songId="s1" ownerId="owner" />)
    await waitFor(() => expect(screen.getByText('עיצוב קאבר')).toBeTruthy())
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(screen.getByLabelText('status בעבודה').textContent).toBe('בעבודה')
    expect(screen.getByText(/שורה 1/).textContent).toBe('שורה 1\nשורה 2')
    expect(screen.getByText('מעצב/ת גרפי/ת')).toBeTruthy()
    expect(screen.getByText('דנה')).toBeTruthy()
    expect(screen.getByText(`due ${formatAbsoluteDateIL('2026-11-05', 'he')}`)).toBeTruthy()
    // v0.11.91 — "internal notes" are the owner's; visitors don't see them.
    expect(screen.queryByText('הערה פנימית')).toBeNull()
    expect(screen.queryByText('checklist.intro')).toBeNull()
  })

  it('owner still sees their internal notes (v0.11.91)', async () => {
    mocks.rows = [row({ id: 'x', title: 'עיצוב קאבר', notes: 'הערה פנימית' })]
    renderOwner()
    await waitFor(() => expect(screen.getByText('הערה פנימית')).toBeTruthy())
  })

  it('roles are shown in the reader\'s language (v0.11.91)', async () => {
    mocks.locale = 'en'
    mocks.rows = [row({ id: 'x', title: 'Cover', role: 'מעצב/ת גרפי/ת' })]
    render(<SongProductionChecklist songId="s1" ownerId="owner" />)
    await waitFor(() => expect(screen.getByText('Cover')).toBeTruthy())
    expect(screen.queryByText('מעצב/ת גרפי/ת')).toBeNull()
  })

  it('progress line counts done vs total and the open remainder; done titles are struck through', async () => {
    mocks.rows = ROWS
    render(<SongProductionChecklist songId="s1" ownerId="owner" currentUserId="someone" />)
    await waitFor(() => expect(screen.getByText('1/3 done', { exact: false })).toBeTruthy())
    expect(screen.getByText('2 open')).toBeTruthy()
    expect(screen.getByText('הקלטה').className).toContain('line-through')
    expect(screen.getByText('מיקס').className).not.toContain('line-through')
    // Row order follows the fetched order.
    const titles = within(screen.getByRole('list')).getAllByRole('listitem').map(
      (li) => li.querySelector('p')?.textContent,
    )
    expect(titles).toEqual(['הקלטה', 'מיקס', 'מאסטרינג'])
  })

  it('progress line omits the open count when everything is done', async () => {
    mocks.rows = [row({ id: 'a', status: 'done' })]
    renderOwner()
    await waitFor(() => expect(screen.getByText('1/1 done')).toBeTruthy())
    expect(screen.queryByText(/open$/)).toBeNull()
  })

  it('owner add: trims fields, nulls empties, appends at max position + 1, refetches and closes', async () => {
    mocks.rows = [row({ id: 'a', position: 4 }), row({ id: 'b', position: 7 })]
    renderOwner()
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'checklist.add_new_aria' }))
    expect(screen.getByRole('heading', { level: 3, name: 'checklist.new_task_heading' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'checklist.add_new_aria' })).toBeNull()

    const save = screen.getByRole('button', { name: 'checklist.save_new' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/checklist.field_title/), { target: { value: '  קליפ  ' } })
    expect(save.disabled).toBe(false)
    fireEvent.change(screen.getByLabelText('checklist.field_role'), { target: { value: ' במאי/ת ' } })
    fireEvent.change(screen.getByLabelText('checklist.field_assignee'), { target: { value: '   ' } })
    fireEvent.change(screen.getByLabelText('checklist.field_due'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('checklist.field_description'), { target: { value: ' תיאור ' } })
    fireEvent.change(screen.getByLabelText('checklist.field_internal_notes'), { target: { value: '' } })

    await userEvent.click(save)
    await waitFor(() => expect(selects()).toHaveLength(2))
    expect(writes()).toEqual([
      {
        table: TABLE,
        op: 'insert',
        payload: {
          song_id: 's1',
          title: 'קליפ',
          description: 'תיאור',
          role: 'במאי/ת',
          status: 'pending',
          assignee_name: null,
          due_date: '2026-12-01',
          notes: null,
          position: 8,
        },
        eqs: [],
        orders: [],
      },
    ])
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'checklist.new_task_heading' })).toBeNull(),
    )
    expect(screen.getByRole('button', { name: 'checklist.add_new_aria' })).toBeTruthy()
  })

  it('owner add on an empty list starts at position 0; insert error keeps the form open', async () => {
    mocks.writeError = { insert: { message: 'rls' } }
    renderOwner()
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'checklist.add_new_aria' }))
    expect(screen.queryByText('checklist.intro')).toBeNull()
    fireEvent.change(screen.getByLabelText(/checklist.field_title/), { target: { value: 'א' } })
    await userEvent.click(screen.getByRole('button', { name: 'checklist.save_new' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('checklist.err_save_retry'))
    expect((writes()[0].payload as { position: number }).position).toBe(0)
    expect(selects()).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'checklist.new_task_heading' })).toBeTruthy()
  })

  it('owner add cancel closes the form, clears the draft and the error', async () => {
    renderOwner()
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'checklist.add_new_aria' }))
    fireEvent.change(screen.getByLabelText(/checklist.field_title/), { target: { value: 'טיוטה' } })
    await userEvent.click(screen.getByRole('button', { name: 'checklist.cancel' }))
    expect(screen.queryByRole('heading', { name: 'checklist.new_task_heading' })).toBeNull()
    expect(screen.getByText('checklist.intro')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'checklist.add_new_aria' }))
    expect((screen.getByLabelText(/checklist.field_title/) as HTMLInputElement).value).toBe('')
    expect(writes()).toHaveLength(0)
  })

  it('owner status pill cycles pending → in_progress optimistically with a single update', async () => {
    mocks.rows = [row({ id: 'b', status: 'pending' })]
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'change status ממתין' })).toBeTruthy())
    await userEvent.click(screen.getByRole('button', { name: 'change status ממתין' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'change status בעבודה' })).toBeTruthy())
    expect(screen.getByRole('button', { name: 'change status בעבודה' }).getAttribute('title')).toBe(
      'checklist.status_change_title',
    )
    expect(writes()).toEqual([
      { table: TABLE, op: 'update', payload: { status: 'in_progress' }, eqs: [['id', 'b']], orders: [] },
    ])
    // No refetch after a successful status change.
    expect(selects()).toHaveLength(1)
  })

  it('owner status change reverts and alerts on failure; done cycles back to pending', async () => {
    mocks.rows = [row({ id: 'a', status: 'done' })]
    mocks.writeError = { update: { message: 'nope' } }
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'change status הושלם' })).toBeTruthy())
    await userEvent.click(screen.getByRole('button', { name: 'change status הושלם' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('checklist.err_status_update'))
    expect(screen.getByRole('button', { name: 'change status הושלם' })).toBeTruthy()
    expect(writes()[0].payload).toEqual({ status: 'pending' })
  })

  it('owner edit: prefilled form, trimmed update payload without status/position, refetch', async () => {
    mocks.rows = [
      row({
        id: 'e1',
        title: 'מיקס',
        description: 'ישן',
        role: 'מיקסר/ית',
        assignee_name: 'רון',
        due_date: '2026-11-01',
        notes: 'n',
      }),
    ]
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'checklist.edit_task' })).toBeTruthy())
    await userEvent.click(screen.getByRole('button', { name: 'checklist.edit_task' }))
    expect(screen.getByRole('heading', { level: 3, name: 'checklist.edit_heading' })).toBeTruthy()
    // Add button is hidden while a row is being edited.
    expect(screen.queryByRole('button', { name: 'checklist.add_new_aria' })).toBeNull()
    const val = (label: string | RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value
    expect(val(/checklist.field_title/)).toBe('מיקס')
    expect(val('checklist.field_description')).toBe('ישן')
    expect(val('checklist.field_role')).toBe('מיקסר/ית')
    expect(val('checklist.field_assignee')).toBe('רון')
    expect(val('checklist.field_due')).toBe('2026-11-01')
    expect(val('checklist.field_internal_notes')).toBe('n')

    fireEvent.change(screen.getByLabelText(/checklist.field_title/), { target: { value: ' מיקס סופי ' } })
    fireEvent.change(screen.getByLabelText('checklist.field_description'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('checklist.field_due'), { target: { value: '' } })
    await userEvent.click(screen.getByRole('button', { name: 'checklist.save_edit' }))
    await waitFor(() => expect(selects()).toHaveLength(2))
    expect(writes()).toEqual([
      {
        table: TABLE,
        op: 'update',
        payload: {
          title: 'מיקס סופי',
          description: null,
          role: 'מיקסר/ית',
          assignee_name: 'רון',
          due_date: null,
          notes: 'n',
        },
        eqs: [['id', 'e1']],
        orders: [],
      },
    ])
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'checklist.edit_heading' })).toBeNull())
  })

  it('owner edit: empty title disables save; cancel leaves the row untouched', async () => {
    mocks.rows = [row({ id: 'e1', title: 'מיקס' })]
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'checklist.edit_task' })).toBeTruthy())
    await userEvent.click(screen.getByRole('button', { name: 'checklist.edit_task' }))
    fireEvent.change(screen.getByLabelText(/checklist.field_title/), { target: { value: '   ' } })
    expect((screen.getByRole('button', { name: 'checklist.save_edit' }) as HTMLButtonElement).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'checklist.cancel' }))
    expect(screen.getByText('מיקס')).toBeTruthy()
    expect(writes()).toHaveLength(0)
  })

  it('owner delete: asks with the title; declining writes nothing, confirming deletes by id and refetches', async () => {
    mocks.rows = [row({ id: 'd1', title: 'הפצה' })]
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'checklist.delete_task' })).toBeTruthy())
    const confirmFn = vi.fn(() => false)
    vi.stubGlobal('confirm', confirmFn)
    await userEvent.click(screen.getByRole('button', { name: 'checklist.delete_task' }))
    expect(confirmFn).toHaveBeenCalledWith('delete הפצה?')
    expect(writes()).toHaveLength(0)

    confirmFn.mockReturnValue(true)
    await userEvent.click(screen.getByRole('button', { name: 'checklist.delete_task' }))
    await waitFor(() => expect(selects()).toHaveLength(2))
    expect(writes()).toEqual([{ table: TABLE, op: 'delete', eqs: [['id', 'd1']], orders: [] }])
  })

  it('owner delete error shows the short delete alert', async () => {
    mocks.rows = [row({ id: 'd1' })]
    mocks.writeError = { delete: { message: 'x' } }
    renderOwner()
    await waitFor(() => expect(screen.getByRole('button', { name: 'checklist.delete_task' })).toBeTruthy())
    await userEvent.click(screen.getByRole('button', { name: 'checklist.delete_task' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('checklist.err_delete_short'))
    expect(selects()).toHaveLength(1)
  })

  it('owner reorder: edge arrows disabled; moving swaps the two positions in two updates then refetches', async () => {
    mocks.rows = ROWS
    renderOwner()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'checklist.move_up' })).toHaveLength(3))
    const ups = screen.getAllByRole('button', { name: 'checklist.move_up' }) as HTMLButtonElement[]
    const downs = screen.getAllByRole('button', { name: 'checklist.move_down' }) as HTMLButtonElement[]
    expect(ups.map((b) => b.disabled)).toEqual([true, false, false])
    expect(downs.map((b) => b.disabled)).toEqual([false, false, true])

    await userEvent.click(downs[0])
    await waitFor(() => expect(selects()).toHaveLength(2))
    expect(writes()).toEqual([
      { table: TABLE, op: 'update', payload: { position: 1 }, eqs: [['id', 'a']], orders: [] },
      { table: TABLE, op: 'update', payload: { position: 0 }, eqs: [['id', 'b']], orders: [] },
    ])
  })

  it('owner reorder failure refetches and then shows the reorder alert (v0.11.91)', async () => {
    mocks.rows = ROWS
    mocks.writeError = { update: { message: 'x' } }
    renderOwner()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'checklist.move_up' })).toHaveLength(3))
    await userEvent.click(screen.getAllByRole('button', { name: 'checklist.move_up' })[2])
    await waitFor(() => expect(selects()).toHaveLength(2))
    // Before v0.11.91 the refetch's setError('') wiped this message.
    await waitFor(() => expect(screen.getByText('checklist.err_reorder_short')).toBeTruthy())
    expect(writes().map((w) => [w.payload, w.eqs])).toEqual([
      [{ position: 1 }, [['id', 'c']]],
      [{ position: 2 }, [['id', 'b']]],
    ])
  })

  it('assignee chip: linked profile links to /pro/<username> with avatar; free-text name otherwise', async () => {
    mocks.rows = [
      row({
        id: 'p',
        title: 'עם פרופיל',
        assignee_name: 'שם חופשי',
        assignee: { id: 'u9', username: 'noa', display_name: 'נועה', avatar_url: 'https://x.test/a.png', city: null },
      }),
      row({
        id: 'q',
        title: 'בלי תצוגה',
        position: 1,
        assignee: { id: 'u8', username: 'dan', display_name: null, avatar_url: null, city: null },
      }),
      row({ id: 'r', title: 'טקסט בלבד', position: 2, assignee_name: 'יוסי' }),
    ]
    render(<SongProductionChecklist songId="s1" ownerId="owner" />)
    await waitFor(() => expect(screen.getByText('נועה')).toBeTruthy())
    const noa = screen.getByRole('link', { name: 'נועה' })
    expect(noa.getAttribute('href')).toBe('/pro/noa')
    expect(noa.getAttribute('title')).toBe('profile of נועה')
    expect(noa.querySelector('img')).toBeTruthy()
    expect(screen.queryByText('שם חופשי')).toBeNull()
    const dan = screen.getByRole('link', { name: 'dan' })
    expect(dan.getAttribute('href')).toBe('/pro/dan')
    expect(dan.querySelector('img')).toBeNull()
    expect(screen.getByText('יוסי').closest('a')).toBeNull()
  })

  it('fetch error: owner sees the load alert and an empty list', async () => {
    mocks.selectError = { message: 'boom' }
    renderOwner()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('checklist.err_load'))
    expect(screen.getByText('checklist.intro')).toBeTruthy()
  })
})
