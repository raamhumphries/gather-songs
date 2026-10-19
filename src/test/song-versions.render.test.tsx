/**
 * src/test/song-versions.render.test.tsx  (v0.11.93 — song page S-2)
 *
 * The owner's versions manager, against a recording fake Supabase:
 *   - add a version with a credit → insert version (next position),
 *     clear + insert credits, refresh;
 *   - a new upload → storage upload, a non-primary song_files row, and
 *     the version points at it;
 *   - an unknown @username stops the save before anything is written;
 *   - a validation problem is shown and nothing is written;
 *   - edit updates in place; delete asks first.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

interface Call { table: string; op: string; payload?: unknown; filters: [string, string, unknown][] }

const mocks = vi.hoisted(() => ({
  calls: [] as Call[],
  uploads: [] as string[],
  profiles: [] as { id: string; username: string }[],
  refresh: vi.fn(),
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    storage: {
      from: () => ({
        upload: async (p: string) => { mocks.uploads.push(p); return { error: null } },
      }),
    },
    from: (table: string) => {
      const call: Call = { table, op: '', filters: [] }
      mocks.calls.push(call)
      const result = () => {
        if (table === 'profiles') return { data: mocks.profiles, error: null }
        if (call.op === 'insert' && table === 'song_versions') return { data: { id: 'new-v' }, error: null }
        if (call.op === 'insert' && table === 'song_files') return { data: { id: 'new-file' }, error: null }
        return { data: null, error: null }
      }
      const builder: Record<string, unknown> = {
        select: () => { if (!call.op) call.op = 'select'; return builder },
        insert: (payload: unknown) => { call.op = 'insert'; call.payload = payload; return builder },
        update: (payload: unknown) => { call.op = 'update'; call.payload = payload; return builder },
        delete: () => { call.op = 'delete'; return builder },
        eq: (col: string, val: unknown) => { call.filters.push(['eq', col, val]); return builder },
        in: (col: string, val: unknown) => { call.filters.push(['in', col, val]); return builder },
        single: () => Promise.resolve(result()),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve),
      }
      return builder
    },
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { SongVersionsManager, type ManagedVersion } from '@/c/sng/versions/SongVersionsManager'

const files = [{ id: 'f-main', file_name: 'main.mp3', is_primary: true }]
const existing: ManagedVersion = {
  id: 'v1', song_id: 's1', title: 'דמו', kind: 'demo', recorded_on: null, about: null, file_id: null,
  youtube_url: null, spotify_url: null, suno_url: null, suno_embed_url: null, position: 3,
  created_at: '', updated_at: '', credits: [],
}

const writes = (table: string) => mocks.calls.filter((c) => c.table === table && c.op !== 'select')

beforeEach(() => {
  mocks.calls = []
  mocks.uploads = []
  mocks.profiles = []
  mocks.refresh.mockReset()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

function openNew(versions: ManagedVersion[] = []) {
  render(<SongVersionsManager songId="s1" ownerId="me" versions={versions} files={files} />)
  fireEvent.click(screen.getByRole('button', { name: 'versions.add' }))
  fireEvent.change(screen.getByLabelText('versions.field_title'), { target: { value: 'אקוסטית בבית' } })
}

describe('SongVersionsManager', () => {
  it('shows the empty state and opens the form', () => {
    render(<SongVersionsManager songId="s1" ownerId="me" versions={[]} files={files} />)
    expect(screen.getByText('versions.empty')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'versions.add' }))
    expect(screen.getByLabelText('versions.field_title')).toBeTruthy()
  })

  it('adds a version with a credit at the next position', async () => {
    mocks.profiles = [{ id: 'u-noa', username: 'noa' }]
    openNew([existing])
    fireEvent.click(screen.getByLabelText('songpage.kind_acoustic'))
    fireEvent.click(screen.getByRole('button', { name: 'versions.credit_add' }))
    fireEvent.change(screen.getByLabelText('versions.credit_username'), { target: { value: '@noa' } })
    fireEvent.change(screen.getByLabelText('versions.credit_role'), { target: { value: 'שירה' } })
    fireEvent.click(screen.getByRole('button', { name: 'versions.save' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    const [insert] = writes('song_versions')
    expect(insert.payload).toMatchObject({ song_id: 's1', title: 'אקוסטית בבית', kind: 'acoustic', position: 4, file_id: null })
    const credits = writes('song_version_credits')
    expect(credits.map((c) => c.op)).toEqual(['delete', 'insert'])
    expect(credits[0].filters).toEqual([['eq', 'version_id', 'new-v']])
    expect(credits[1].payload).toEqual([{ version_id: 'new-v', song_id: 's1', profile_id: 'u-noa', name: null, role: 'שירה', position: 0 }])
  })

  it('uploads a new file as a non-primary song file and links it', async () => {
    openNew()
    fireEvent.click(screen.getByLabelText(/versions.audio_upload/, { selector: 'input[type=radio]' }))
    const file = new File(['x'], 'demo take.mp3', { type: 'audio/mpeg' })
    fireEvent.change(screen.getByLabelText(/versions.audio_upload/, { selector: 'input[type=file]' }), { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: 'versions.save' }))

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    expect(mocks.uploads[0]).toMatch(/^me\/s1\/\d+_demo_take\.mp3$/)
    expect(writes('song_files')[0].payload).toMatchObject({ song_id: 's1', owner_id: 'me', is_primary: false, file_name: 'demo take.mp3' })
    expect(writes('song_versions')[0].payload).toMatchObject({ file_id: 'new-file' })
  })

  it('can use one of the song files already uploaded', async () => {
    openNew()
    fireEvent.click(screen.getByLabelText(/main\.mp3/))
    fireEvent.click(screen.getByRole('button', { name: 'versions.save' }))
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    expect(writes('song_versions')[0].payload).toMatchObject({ file_id: 'f-main' })
  })

  it('stops on an unknown @username before writing anything', async () => {
    openNew()
    fireEvent.click(screen.getByRole('button', { name: 'versions.credit_add' }))
    fireEvent.change(screen.getByLabelText('versions.credit_username'), { target: { value: 'ghost' } })
    fireEvent.click(screen.getByRole('button', { name: 'versions.save' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('versions.err_unknown_user'))
    expect(writes('song_versions')).toEqual([])
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('shows a validation problem and writes nothing', async () => {
    openNew()
    const yt = screen.getByLabelText('versions.field_youtube')
    fireEvent.change(yt, { target: { value: 'javascript:alert(1)' } })
    // v0.11.95 — the problem shows under the field and saving is blocked.
    expect(yt.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(yt.getAttribute('aria-describedby')!)?.textContent).toBe('links.not_a_link')
    const save = screen.getByRole('button', { name: 'versions.save' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.submit(save.closest('form')!)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('versions.err_link_invalid'))
    expect(mocks.calls).toEqual([])
  })

  it('edits a version in place', async () => {
    render(<SongVersionsManager songId="s1" ownerId="me" versions={[existing]} files={files} />)
    fireEvent.click(screen.getByRole('button', { name: 'versions.edit' }))
    expect((screen.getByLabelText('versions.field_title') as HTMLInputElement).value).toBe('דמו')
    fireEvent.change(screen.getByLabelText('versions.field_about'), { target: { value: 'הוקלט בטלפון' } })
    fireEvent.click(screen.getByRole('button', { name: 'versions.save' }))
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    const [update] = writes('song_versions')
    expect(update.op).toBe('update')
    expect(update.filters).toEqual([['eq', 'id', 'v1']])
    expect(update.payload).toMatchObject({ title: 'דמו', about: 'הוקלט בטלפון' })
  })

  it('deletes after confirming', async () => {
    render(<SongVersionsManager songId="s1" ownerId="me" versions={[existing]} files={files} />)
    fireEvent.click(screen.getByRole('button', { name: 'versions.delete' }))
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    expect(writes('song_versions')[0]).toMatchObject({ op: 'delete', filters: [['eq', 'id', 'v1']] })
    expect(screen.queryByText('דמו')).toBeNull()
  })
})
