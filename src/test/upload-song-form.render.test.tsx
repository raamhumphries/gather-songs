/**
 * src/test/upload-song-form.render.test.tsx  (v0.11.93)
 *
 * Behaviour lock for `<UploadSongForm>`, written BEFORE the C-6 split
 * (helpers, the state/submit hook and the three step sections moved
 * into `src/c/sng/upload/`) and run unchanged after it — the split must
 * not change what users see or what gets written to Supabase/storage.
 * Pins:
 *
 *   - step 1 fields, defaults, option lists, the "next" gate on title
 *   - tags (trim, dedupe, max 10, Enter key, remove) and the public toggle
 *   - step navigation (buttons + the step indicator only goes back)
 *   - cover / audio validation (size + type) and their previews
 *   - the review summary on step 3
 *   - submit: profile check / fallback upsert, cover upload, the exact
 *     `songs` insert payload (Suno + lyrics_lang normalisation), audio
 *     upload + `song_files` row, `song_tags` rows, call order, redirect
 *   - failures: fatal (profile, cover, song insert, no id, non-Error
 *     throw) vs non-fatal (audio upload), loading state
 *
 * The Supabase client is a recording fake: every `.from()` chain and
 * every storage call is captured in order. `t` returns the key, except
 * for the templated strings below, which keep their placeholders so the
 * substitutions are visible.
 *
 * v0.11.95 (U-5b) — the six issues this lock pinned are fixed and the
 * assertions updated: a valid cover clears the error, the genre is
 * localised on step 3, title / YouTube / Spotify are trimmed (empty
 * link → NULL), a cover uploaded before a failed insert is removed,
 * audio / tag failures show a notice + link instead of redirecting,
 * file inputs reset, the preview URL is revoked, and the step dots
 * have names / `aria-current` / `disabled`.
 *
 * v0.11.95 (operator follow-up) — "what are you uploading?" (song /
 * lyrics only / a version of someone's lyrics, the last only when m023
 * is installed), a playable source required for songs, and links that
 * won't play blocked with a message. The songs-table probe for m023 is
 * left out of the call-order lists (`flow()`).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import {
  GENRES,
  LYRICS_LANG_OPTIONS,
  SONG_TYPE_LABELS,
  READINESS_LABELS,
  CONTRACT_LABELS,
  localizeSongType,
  localizeReadiness,
  localizeContractLabel,
  localizeGenre,
} from '@/lib/constants'

interface RecordedCall {
  kind: 'db' | 'storage'
  table: string
  op: string
  payload?: unknown
  options?: unknown
  select?: string
  eqs: [string, unknown][]
  file?: File
}

const mocks = vi.hoisted(() => ({
  calls: [] as RecordedCall[],
  profile: { id: 'user-1234567890' } as unknown,
  profileGate: null as Promise<void> | null,
  profileThrow: undefined as unknown,
  upsertError: null as unknown,
  song: { id: 'song-1' } as unknown,
  songError: null as unknown,
  uploadError: {} as Record<string, unknown>,
  insertError: {} as Record<string, unknown>,
  removeError: null as unknown,
  push: vi.fn(),
  capture: vi.fn(),
  locale: 'he' as 'he' | 'en',
  lyricsColumn: false,
  lyricsSearch: [] as unknown[],
  embedStatus: 'ok' as string,
  // v0.11.135 (m032) — `storage_room`: undefined = no rpc (before m032).
  room: undefined as boolean | undefined,
  rpcCalls: [] as [string, unknown][],
}))

vi.mock('@/lib/sb/client', () => {
  function from(table: string) {
    const call: RecordedCall = { kind: 'db', table, op: '', eqs: [] }
    const finish = async (): Promise<unknown> => {
      if (table === 'songs' && call.op === 'select') {
        if (call.select === 'lyrics_source_song_id') {
          return { data: [], error: mocks.lyricsColumn ? null : { code: '42703' } }
        }
        if (call.eqs.some(([k]) => k === 'id')) return { data: mocks.lyricsSearch[0] ?? null, error: null }
        return { data: mocks.lyricsSearch, error: null }
      }
      if (table === 'profiles' && call.op === 'select') {
        if (mocks.profileGate) await mocks.profileGate
        if (mocks.profileThrow !== undefined) throw mocks.profileThrow
        return { data: mocks.profile, error: null }
      }
      if (table === 'profiles' && call.op === 'upsert') return { error: mocks.upsertError }
      if (table === 'songs') return { data: mocks.song, error: mocks.songError }
      return { error: mocks.insertError[table] ?? null }
    }
    const builder = {
      select: (s: string) => {
        if (call.op) call.select = s
        else { call.op = 'select'; call.select = s; mocks.calls.push(call) }
        return builder
      },
      insert: (p: unknown) => { call.op = 'insert'; call.payload = p; mocks.calls.push(call); return builder },
      upsert: (p: unknown, o: unknown) => {
        call.op = 'upsert'; call.payload = p; call.options = o; mocks.calls.push(call); return builder
      },
      eq: (col: string, val: unknown) => { call.eqs.push([col, val]); return builder },
      is: (col: string, val: unknown) => { call.eqs.push([`is:${col}`, val]); return builder },
      not: () => builder,
      ilike: (col: string, val: unknown) => { call.eqs.push([`ilike:${col}`, val]); return builder },
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => finish(),
      single: () => finish(),
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => finish().then(res, rej),
    }
    return builder
  }
  const storage = {
    from: (bucket: string) => ({
      upload: async (path: string, file: File, options: unknown) => {
        mocks.calls.push({ kind: 'storage', table: bucket, op: 'upload', payload: path, options, eqs: [], file })
        return { data: { path }, error: mocks.uploadError[bucket] ?? null }
      },
      remove: async (paths: string[]) => {
        mocks.calls.push({ kind: 'storage', table: bucket, op: 'remove', payload: paths, eqs: [] })
        return { data: [], error: mocks.removeError }
      },
      getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${bucket}/${path}` } }),
    }),
  }
  const rpc = async (fn: string, args: unknown) => {
    if (mocks.room === undefined) throw new TypeError('rpc is not a function')
    mocks.rpcCalls.push([fn, args])
    return { data: mocks.room, error: null }
  }
  const client = { from, storage, rpc }
  return { createClient: () => client }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
  usePathname: () => '/songs/new',
}))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: mocks.capture }))
vi.mock('@/i18n/I18nProvider', () => {
  const templates: Record<string, string> = {
    'upload.err_audio_too_big': 'audio too big {mb}',
    'upload.err_profile_create': 'profile failed: {message}',
    'upload.err_cover_upload': 'cover failed: {message}',
    'upload.err_song_create': 'song failed: {message}',
    'upload.tag_remove_aria': 'remove {tag}',
    'upload.audio_upload_hint': 'audio hint {mb}',
    'upload.audio_input_aria': 'audio input {mb}',
    'upload.step_dot_aria': 'step {n}: {name}',
  }
  return {
    useTranslation: () => ({ t: (key: string) => templates[key] ?? key, locale: mocks.locale }),
  }
})

import { UploadSongForm } from '@/c/sng/UploadSongForm'
import { clearYouTubeEmbedCache } from '@/lib/useYouTubeEmbedCheck'

const USER = 'user-1234567890'
const NOW = 1_700_000_000_000
const YT = 'dQw4w9WgXcQ'
const UUID = '0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'
const SPOTIFY = 'https://open.spotify.com/track/abc123'

/**
 * Every recorded call except the m023 probe and lyrics searches — and
 * (v0.11.142) the m033 probe of the "Behind the song" hint under the lyrics.
 */
const flow = () => mocks.calls.filter((c) => !(c.table === 'songs' && c.op === 'select') && !(c.table === 'song_story' && c.op === 'select'))
const flowKeys = () => flow().map((c) => `${c.kind}:${c.table}:${c.op}`)
const dbWrites = () => mocks.calls.filter((c) => c.kind === 'db' && c.op !== 'select')
const storageCalls = () => mocks.calls.filter((c) => c.kind === 'storage')
const dot = (n: number) =>
  screen.getByRole('button', { name: new RegExp(`^step ${n}: `) }) as HTMLButtonElement
const callOf = (table: string, op: string) => mocks.calls.find((c) => c.table === table && c.op === op)

function fileOf(name: string, type: string, size: number): File {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

const field = (label: string | RegExp) =>
  screen.getByLabelText(label, { selector: 'input, textarea, select' }) as HTMLInputElement
const btn = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const type = (label: string | RegExp, value: string) => fireEvent.change(field(label), { target: { value } })
const pick = (label: string | RegExp, file: File) => fireEvent.change(field(label), { target: { files: [file] } })
const click = (name: string | RegExp) => fireEvent.click(btn(name))
/** v0.11.125 — the contract type is radios too now; "what are you uploading?" is the other group. */
const KINDS = ['song', 'lyrics', 'lyrics_version']
const kindRadios = () => (screen.getAllByRole('radio') as HTMLInputElement[]).filter((r) => KINDS.includes(r.value))
const contractGroup = () => screen.getByRole('group', { name: /upload\.field_contract_short/ })
const contractRadios = () => within(contractGroup()).getAllByRole('radio') as HTMLInputElement[]

function renderForm() {
  return render(<UploadSongForm userId={USER} />)
}

/** Fill the title, add a Spotify link (a song needs a source) and walk to step 3. */
function toReview(title = 'שיר חדש') {
  type(/upload.field_title_short/, title)
  click('upload.next_btn')
  type('Spotify', SPOTIFY)
  click('upload.next_btn')
  expect(screen.getByRole('heading', { name: 'upload.step3_heading' })).toBeTruthy()
}

async function submitAndSettle() {
  click('upload.submit_btn')
  await waitFor(() => expect(btn(/upload.submit/).textContent).toBe('upload.submit_btn'))
}

const DEFAULT_SONG = {
  title: 'שיר חדש',
  description: '',
  lyrics: '',
  lyrics_lang: null,
  song_type: 'complete_song',
  genre: '',
  readiness: 'draft',
  contract_type: 'A',
  youtube_url: null,
  spotify_url: SPOTIFY,
  suno_url: null,
  suno_embed_url: null,
  is_public: true,
  owner_id: USER,
  cover_url: null,
}

describe('<UploadSongForm> behaviour lock (C-6)', () => {
  beforeEach(() => {
    mocks.calls = []
    mocks.profile = { id: USER }
    mocks.profileGate = null
    mocks.profileThrow = undefined
    mocks.upsertError = null
    mocks.song = { id: 'song-1' }
    mocks.songError = null
    mocks.uploadError = {}
    mocks.insertError = {}
    mocks.removeError = null
    mocks.locale = 'he'
    mocks.lyricsColumn = false
    mocks.lyricsSearch = []
    mocks.embedStatus = 'ok'
    mocks.room = undefined
    mocks.rpcCalls = []
    clearYouTubeEmbedCache()
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ status: mocks.embedStatus }) })))
    mocks.push.mockClear()
    mocks.capture.mockClear()
    URL.createObjectURL = vi.fn(() => 'blob:cover-preview')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('step 1 renders every field with its label, defaults and option lists', () => {
    renderForm()
    expect(screen.getByRole('heading', { level: 2, name: 'upload.step1_heading' })).toBeTruthy()
    const title = field(/upload.field_title_short/)
    expect(title.value).toBe('')
    expect(title.required).toBe(true)
    expect(title.getAttribute('aria-required')).toBe('true')
    expect(title.getAttribute('aria-invalid')).toBe('false')
    expect(title.placeholder).toBe('upload.field_title_ph')
    expect(field('upload.field_description_short').tagName).toBe('TEXTAREA')
    const lyrics = field('upload.field_lyrics_short')
    expect(lyrics.getAttribute('dir')).toBe('rtl')
    expect(document.getElementById(lyrics.getAttribute('aria-describedby')!)?.textContent).toBe(
      'upload.lyrics_help_full',
    )

    const lang = field('upload.field_lyrics_lang') as unknown as HTMLSelectElement
    expect(lang.value).toBe('')
    expect(Array.from(lang.options).map((o) => o.value)).toEqual(['', ...LYRICS_LANG_OPTIONS])
    expect(lang.options[0].textContent).toBe('upload.lyrics_lang_unspecified')

    const songType = field('upload.field_song_type_short') as unknown as HTMLSelectElement
    expect(songType.value).toBe('complete_song')
    expect(Array.from(songType.options).map((o) => o.value)).toEqual(
      Object.keys(SONG_TYPE_LABELS).filter((k) => k !== 'lyrics_only'),
    )
    // "What are you uploading?" — song is the default; no m023 → two choices.
    const kinds = kindRadios()
    expect(kinds.map((r) => r.value)).toEqual(['song', 'lyrics'])
    expect(kinds[0].checked).toBe(true)
    const genre = field('upload.field_genre_short') as unknown as HTMLSelectElement
    expect(genre.value).toBe('')
    expect(Array.from(genre.options).map((o) => o.value)).toEqual(['', ...GENRES])
    const readiness = field('upload.field_readiness_short') as unknown as HTMLSelectElement
    expect(readiness.value).toBe('draft')
    expect(Array.from(readiness.options).map((o) => o.value)).toEqual(Object.keys(READINESS_LABELS))
    // v0.11.125 (R-1) — visible choices, not a drop-down; no default yet → A.
    expect(contractRadios().map((r) => r.value)).toEqual(Object.keys(CONTRACT_LABELS))
    expect(contractRadios().find((r) => r.checked)?.value).toBe('A')
    expect(within(contractGroup()).getByRole('button', { name: 'rights.help_open' })).toBeTruthy()

    expect(field('upload.field_tags_short').placeholder).toBe('upload.tag_add_ph')
    const toggle = field('upload.toggle_public')
    expect(toggle.type).toBe('checkbox')
    expect(toggle.checked).toBe(true)
    // Step indicator: three numbered buttons, named, current one marked.
    expect(screen.getAllByRole('button').slice(0, 3).map((b) => b.textContent)).toEqual(['1', '2', '3'])
    expect(dot(1).getAttribute('aria-label')).toBe('step 1: upload.step1_heading')
    expect(dot(1).getAttribute('aria-current')).toBe('step')
    expect(dot(1).type).toBe('button')
    expect(dot(2).getAttribute('aria-current')).toBeNull()
    expect([dot(2).disabled, dot(3).disabled]).toEqual([true, true])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('"next" is disabled until the title has non-whitespace content', () => {
    renderForm()
    expect(btn('upload.next_btn').disabled).toBe(true)
    type(/upload.field_title_short/, '   ')
    expect(btn('upload.next_btn').disabled).toBe(true)
    type(/upload.field_title_short/, 'א')
    expect(btn('upload.next_btn').disabled).toBe(false)
  })

  it('tags: trimmed, deduped, Enter adds, empty ignored, max 10, removable', () => {
    renderForm()
    const list = screen.getByRole('list', { name: 'upload.tags_selected_aria' })
    type('upload.field_tags_short', '  שמח  ')
    click('upload.tag_add_aria')
    expect(field('upload.field_tags_short').value).toBe('')
    type('upload.field_tags_short', 'שמח')
    click('upload.tag_add_aria')
    // Duplicate is not added and the input keeps its text.
    expect(field('upload.field_tags_short').value).toBe('שמח')
    type('upload.field_tags_short', '   ')
    click('upload.tag_add_aria')
    type('upload.field_tags_short', 'עצוב')
    fireEvent.keyDown(field('upload.field_tags_short'), { key: 'Enter' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['שמח', 'עצוב'])

    for (let i = 3; i <= 11; i++) {
      type('upload.field_tags_short', `t${i}`)
      click('upload.tag_add_aria')
    }
    expect(within(list).getAllByRole('listitem')).toHaveLength(10)
    expect(field('upload.field_tags_short').value).toBe('t11')

    click('remove שמח')
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'עצוב', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10',
    ])
  })

  it('public toggle flips its aria-label and visible text', () => {
    renderForm()
    expect(screen.getByText('upload.toggle_public', { selector: 'span' })).toBeTruthy()
    fireEvent.click(field('upload.toggle_public'))
    expect(field('upload.toggle_private').checked).toBe(false)
    expect(screen.getByText('upload.toggle_private', { selector: 'span' })).toBeTruthy()
  })

  it('step 2 renders media + link fields; back/next keep values; indicator only goes back', async () => {
    renderForm()
    // Indicator cannot jump forward from step 1.
    fireEvent.click(dot(3))
    expect(screen.getByRole('heading', { name: 'upload.step1_heading' })).toBeTruthy()

    type(/upload.field_title_short/, 'שם')
    click('upload.next_btn')
    expect(screen.getByRole('heading', { level: 2, name: 'upload.step2_heading' })).toBeTruthy()
    expect(field('upload.cover_input_aria').accept).toBe('image/*')
    expect(field('audio input 20').accept).toBe('audio/*')
    expect(screen.getByText('audio hint 20')).toBeTruthy()
    expect(screen.getByText('upload.cover_upload_hint')).toBeTruthy()
    expect(field('YouTube').placeholder).toBe('https://youtube.com/watch?v=...')
    expect(field('Spotify').placeholder).toBe('https://open.spotify.com/track/...')
    expect(field(/upload.suno_page_field/).placeholder).toBe('https://suno.com/song/...')
    const embed = field(/upload.suno_embed_field/)
    expect(embed.placeholder).toBe('upload.suno_embed_ph')
    expect(document.getElementById(embed.getAttribute('aria-describedby')!)?.textContent).toBe(
      'upload.suno_embed_help_below',
    )
    for (const k of ['upload.suno_explain_aria', 'upload.suno_page_help_aria', 'upload.suno_embed_help_aria']) {
      expect(btn(k)).toBeTruthy()
    }

    type('YouTube', `https://youtu.be/${YT}`)
    click('upload.back_btn')
    expect(field(/upload.field_title_short/).value).toBe('שם')
    click('upload.next_btn')
    expect(field('YouTube').value).toBe(`https://youtu.be/${YT}`)
    await waitFor(() => expect(btn('upload.next_btn').disabled).toBe(false))
    click('upload.next_btn')
    expect(screen.getByRole('heading', { name: 'upload.step3_heading' })).toBeTruthy()
    expect(dot(3).getAttribute('aria-current')).toBe('step')
    expect(dot(2).disabled).toBe(false)
    fireEvent.click(dot(1))
    expect(screen.getByRole('heading', { name: 'upload.step1_heading' })).toBeTruthy()
    fireEvent.click(dot(2))
    expect(screen.getByRole('heading', { name: 'upload.step1_heading' })).toBeTruthy()
  })

  it('cover: rejects > 5MB and non-images; a valid image shows a preview and clears the error', () => {
    renderForm()
    type(/upload.field_title_short/, 'שם')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('big.png', 'image/png', 5 * 1024 * 1024 + 1))
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_cover_too_big')
    pick('upload.cover_input_aria', fileOf('c.txt', 'text/plain', 10))
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_cover_not_image')
    expect(document.querySelector('img')).toBeNull()

    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 5 * 1024 * 1024))
    expect(document.querySelector('img')?.getAttribute('src')).toBe('blob:cover-preview')
    expect(screen.queryByText('upload.cover_upload_hint')).toBeNull()
    // v0.11.95 — like audio, a valid cover clears the previous error.
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('file inputs reset after each pick, so the same file can be picked again', () => {
    renderForm()
    type(/upload.field_title_short/, 'שם')
    click('upload.next_btn')
    const cover = field('upload.cover_input_aria')
    const big = fileOf('big.png', 'image/png', 5 * 1024 * 1024 + 1)
    pick('upload.cover_input_aria', big)
    expect(cover.value).toBe('')
    const audio = field('audio input 20')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    expect(audio.value).toBe('')
  })

  it('the cover preview URL is revoked when replaced and on unmount', () => {
    let n = 0
    URL.createObjectURL = vi.fn(() => `blob:p${++n}`)
    const { unmount } = renderForm()
    type(/upload.field_title_short/, 'שם')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('a.png', 'image/png', 10))
    pick('upload.cover_input_aria', fileOf('b.png', 'image/png', 10))
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:p1')
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith('blob:p2')
    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:p2')
  })

  it('audio: rejects > 20MB and non-audio; a valid file shows its name and clears the error', () => {
    renderForm()
    type(/upload.field_title_short/, 'שם')
    click('upload.next_btn')
    pick('audio input 20', fileOf('big.mp3', 'audio/mpeg', 20 * 1024 * 1024 + 1))
    const alert = screen.getByRole('alert')
    expect(alert.getAttribute('aria-live')).toBe('assertive')
    expect(alert.textContent).toBe('upload.error_labelaudio too big 20')
    pick('audio input 20', fileOf('a.png', 'image/png', 10))
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_audio_not_audio')

    pick('audio input 20', fileOf('song.mp3', 'audio/mpeg', 20 * 1024 * 1024))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('song.mp3')).toBeTruthy()
    expect(screen.queryByText('audio hint 20')).toBeNull()
  })

  it('step 3 summarises the form', () => {
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    fireEvent.change(field('upload.field_song_type_short'), { target: { value: 'melody_only' } })
    fireEvent.change(field('upload.field_genre_short'), { target: { value: GENRES[1] } })
    fireEvent.change(field('upload.field_readiness_short'), { target: { value: 'ready' } })
    fireEvent.click(contractRadios().find((r) => r.value === 'B')!)
    fireEvent.click(field('upload.toggle_public'))
    click('upload.next_btn')
    pick('audio input 20', fileOf('demo.wav', 'audio/wav', 100))
    click('upload.next_btn')
    const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(row('upload.review_name')).toBe('שיר')
    expect(row('upload.review_type')).toBe(localizeSongType('melody_only', 'he'))
    expect(row('upload.review_kind')).toBe('upload.kind_song')
    expect(row('upload.review_genre')).toBe(GENRES[1])
    expect(row('upload.review_readiness')).toBe(localizeReadiness('ready', 'he'))
    expect(row('upload.review_contract')).toBe(localizeContractLabel('B', 'he'))
    expect(row('upload.review_audio')).toBe('✓ demo.wav')
    expect(row('upload.review_visibility')).toBe('upload.review_visibility_priv')
  })

  it('step 3 defaults: em-dash for empty genre / audio, public visibility', () => {
    renderForm()
    toReview()
    const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(row('upload.review_genre')).toBe('—')
    expect(row('upload.review_audio')).toBe('—')
    expect(row('upload.review_visibility')).toBe('upload.review_visibility_pub')
  })

  it('step 3 localises the genre on /en', () => {
    mocks.locale = 'en'
    renderForm()
    fireEvent.change(field('upload.field_genre_short'), { target: { value: GENRES[1] } })
    toReview()
    const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(row('upload.review_genre')).toBe(localizeGenre(GENRES[1], 'en'))
    expect(row('upload.review_genre')).not.toBe(GENRES[1])
  })

  // v0.11.125 (R-1, m029) — a new song starts with the person's default.
  it('the default contract type is filled in, marked, and saved with the song', async () => {
    render(<UploadSongForm userId={USER} contractDefault={{ supported: true, value: 'C' }} />)
    expect(contractRadios().find((r) => r.checked)?.value).toBe('C')
    expect(within(contractGroup()).getByText('rights.your_default')).toBeTruthy()
    expect(screen.getByText('rights.upload_hint_default')).toBeTruthy()
    fireEvent.click(contractRadios().find((r) => r.value === 'D')!)
    expect(screen.getByText('rights.upload_hint_own')).toBeTruthy()
    fireEvent.click(contractRadios().find((r) => r.value === 'C')!)
    toReview()
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toEqual({ ...DEFAULT_SONG, contract_type: 'C' })
  })

  it('after m029 without a default: a tip points to the profile editor', () => {
    render(<UploadSongForm userId={USER} contractDefault={{ supported: true, value: null }} />)
    expect(contractRadios().find((r) => r.checked)?.value).toBe('A')
    expect(screen.getByText('rights.upload_hint_no_default')).toBeTruthy()
  })

  it('minimal submit: profile check, exact songs payload, no uploads/tags, redirect', async () => {
    renderForm()
    toReview()
    await submitAndSettle()
    expect(flowKeys()).toEqual([
      'db:profiles:select',
      'db:songs:insert',
    ])
    expect(callOf('profiles', 'select')).toMatchObject({ select: 'id', eqs: [['id', USER]] })
    const insert = callOf('songs', 'insert')!
    expect(insert.payload).toEqual(DEFAULT_SONG)
    expect(insert.select).toBe(undefined)
    expect(mocks.push).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith('/songs/song-1')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('v0.11.149 (A11Y-1): with m037 the cover gets a description field, saved cleaned in the insert', async () => {
    render(<UploadSongForm userId={USER} altSupported />)
    type(/upload.field_title_short/, 'שיר חדש')
    click('upload.next_btn')
    expect(screen.queryByLabelText('image_alt.label')).toBeNull()
    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 1234))
    type('image_alt.label', '  להקה   על במה ')
    type('Spotify', SPOTIFY)
    click('upload.next_btn')
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toMatchObject({ cover_alt: 'להקה על במה' })
  })

  it('v0.11.149 (A11Y-1): with m037 but no cover, the insert does not name cover_alt', async () => {
    render(<UploadSongForm userId={USER} altSupported />)
    toReview()
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toEqual(DEFAULT_SONG)
  })

  it('full submit: cover upload, normalised payload, audio upload + song_files row, tags, order', async () => {
    renderForm()
    type(/upload.field_title_short/, '  שיר מלא ')
    type('upload.field_description_short', 'תיאור')
    type('upload.field_lyrics_short', 'בית א')
    fireEvent.change(field('upload.field_lyrics_lang'), { target: { value: 'he' } })
    fireEvent.change(field('upload.field_genre_short'), { target: { value: GENRES[0] } })
    type('upload.field_tags_short', 'א')
    click('upload.tag_add_aria')
    type('upload.field_tags_short', 'ב')
    click('upload.tag_add_aria')
    click('upload.next_btn')
    const cover = fileOf('my cover!.png', 'image/png', 1234)
    const audio = fileOf('שיר #1.mp3', 'audio/mpeg', 5678)
    pick('upload.cover_input_aria', cover)
    pick('audio input 20', audio)
    type('YouTube', ` https://youtu.be/${YT}?si=share `)
    type('Spotify', 'https://open.spotify.com/intl-he/track/1')
    type(/upload.suno_page_field/, `  https://suno.com/song/${UUID}  `)
    type(
      /upload.suno_embed_field/,
      `<iframe src="https://suno.com/embed/${UUID}" width="760" height="240"></iframe>`,
    )
    await waitFor(() => expect(btn('upload.next_btn').disabled).toBe(false))
    click('upload.next_btn')

    vi.spyOn(Date, 'now').mockReturnValue(NOW)
    await submitAndSettle()

    expect(flowKeys()).toEqual([
      'db:profiles:select',
      'storage:song-covers:upload',
      'db:songs:insert',
      'storage:song-files:upload',
      'db:song_files:insert',
      'db:song_tags:insert',
    ])
    const coverPath = `${USER}/tmp_${NOW}/${NOW}_my_cover_.png`
    const coverCall = callOf('song-covers', 'upload')!
    expect(coverCall.payload).toBe(coverPath)
    expect(coverCall.file).toBe(cover)
    expect(coverCall.options).toEqual({ upsert: true })

    expect(callOf('songs', 'insert')!.payload).toEqual({
      ...DEFAULT_SONG,
      title: 'שיר מלא',
      description: 'תיאור',
      lyrics: 'בית א',
      lyrics_lang: 'he',
      genre: GENRES[0],
      // v0.11.95 — links are stored in their canonical, playable form.
      youtube_url: `https://www.youtube.com/watch?v=${YT}`,
      spotify_url: 'https://open.spotify.com/track/1',
      suno_url: `https://suno.com/song/${UUID}`,
      suno_embed_url: `https://suno.com/embed/${UUID}`,
      cover_url: `https://cdn.test/song-covers/${coverPath}`,
    })

    const audioPath = `${USER}/song-1/${NOW}______1.mp3`
    const audioCall = callOf('song-files', 'upload')!
    expect(audioCall.payload).toBe(audioPath)
    expect(audioCall.file).toBe(audio)
    expect(audioCall.options).toEqual({ upsert: true })
    expect(callOf('song_files', 'insert')!.payload).toEqual({
      song_id: 'song-1',
      owner_id: USER,
      file_path: audioPath,
      file_name: 'שיר #1.mp3',
      file_type: 'audio/mpeg',
      file_size_bytes: 5678,
      is_primary: true,
    })
    expect(callOf('song_tags', 'insert')!.payload).toEqual([
      { song_id: 'song-1', tag: 'א' },
      { song_id: 'song-1', tag: 'ב' },
    ])
    expect(mocks.push).toHaveBeenCalledWith('/songs/song-1')
  })

  it('a bare Suno embed URL is trimmed; whitespace-only Suno fields become NULL', async () => {
    renderForm()
    type(/upload.field_title_short/, 'שיר חדש')
    click('upload.next_btn')
    type(/upload.suno_page_field/, '   ')
    type(/upload.suno_embed_field/, `  https://suno.com/embed/${UUID}  `)
    click('upload.next_btn')
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toMatchObject({
      suno_url: null,
      suno_embed_url: `https://suno.com/embed/${UUID}`,
    })
  })

  it('a Suno page link alone gives the player a derived embed', async () => {
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    type(/upload.suno_page_field/, `https://suno.com/song/my-song-${UUID}`)
    click('upload.next_btn')
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toMatchObject({
      suno_url: `https://suno.com/song/my-song-${UUID}`,
      suno_embed_url: `https://suno.com/embed/${UUID}`,
    })
  })

  it('missing profile row: upserts a fallback profile, then creates the song', async () => {
    mocks.profile = null
    renderForm()
    toReview()
    await submitAndSettle()
    expect(dbWrites().map((c) => `${c.table}:${c.op}`)).toEqual(['profiles:upsert', 'songs:insert'])
    const upsert = callOf('profiles', 'upsert')!
    expect(upsert.payload).toEqual({ id: USER, username: 'user_user-123' })
    expect(upsert.options).toEqual({ onConflict: 'id', ignoreDuplicates: true })
    expect(mocks.push).toHaveBeenCalledWith('/songs/song-1')
  })

  it('profile upsert failure is fatal: error shown, nothing else written, no redirect', async () => {
    mocks.profile = null
    mocks.upsertError = { message: 'rls' }
    renderForm()
    toReview()
    await submitAndSettle()
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelprofile failed: rls')
    expect(dbWrites().map((c) => c.table)).toEqual(['profiles'])
    expect(storageCalls()).toHaveLength(0)
    expect(mocks.push).not.toHaveBeenCalled()
    expect(btn('upload.submit_btn').disabled).toBe(false)
  })

  it('cover upload failure is fatal: no song insert', async () => {
    mocks.uploadError = { 'song-covers': { message: 'quota' } }
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 10))
    type('Spotify', SPOTIFY)
    click('upload.next_btn')
    await submitAndSettle()
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelcover failed: quota')
    expect(callOf('songs', 'insert')).toBeUndefined()
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('song insert error and missing id are fatal; the form stays on step 3', async () => {
    mocks.songError = { message: 'dup' }
    mocks.song = null
    renderForm()
    toReview()
    await submitAndSettle()
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelsong failed: dup')
    expect(screen.getByRole('heading', { name: 'upload.step3_heading' })).toBeTruthy()

    mocks.songError = null
    mocks.song = {}
    await submitAndSettle()
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_song_no_id')
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('audio upload failure: song kept, no song_files row, tags saved, notice + link instead of redirect', async () => {
    mocks.uploadError = { 'song-files': { message: 'too slow' } }
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    type('upload.field_tags_short', 'תג')
    click('upload.tag_add_aria')
    click('upload.next_btn')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    click('upload.next_btn')
    click('upload.submit_btn')
    await screen.findByRole('status')
    expect(flowKeys()).toEqual([
      'db:profiles:select',
      'db:songs:insert',
      'storage:song-files:upload',
      'db:song_tags:insert',
    ])
    expect(screen.queryByRole('alert')).toBeNull()
    expect(mocks.push).not.toHaveBeenCalled()
    const notice = screen.getByRole('status')
    expect(within(notice).getByText('upload.saved_with_warnings')).toBeTruthy()
    expect(within(notice).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['upload.warn_audio'])
    expect(within(notice).getByRole('link', { name: 'upload.go_to_song' }).getAttribute('href')).toBe('/songs/song-1')
    // No second submit (it would create a duplicate song).
    expect(screen.queryByRole('button', { name: 'upload.submit_btn' })).toBeNull()
    expect(mocks.capture).toHaveBeenCalledWith(
      { message: 'too slow' },
      expect.objectContaining({ route: 'upload-song', userId: USER, extra: { part: 'audio-upload' } }),
    )
  })

  it('song_files row and song_tags failures are reported too (both listed)', async () => {
    mocks.insertError = { song_files: { message: 'rls' }, song_tags: { message: 'rls' } }
    mocks.locale = 'en'
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    type('upload.field_tags_short', 'תג')
    click('upload.tag_add_aria')
    click('upload.next_btn')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    click('upload.next_btn')
    click('upload.submit_btn')
    const notice = await screen.findByRole('status')
    expect(within(notice).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'upload.warn_audio',
      'upload.warn_tags',
    ])
    expect(within(notice).getByRole('link').getAttribute('href')).toBe('/en/songs/song-1')
    expect(mocks.capture.mock.calls.map((c) => (c[1] as { extra: { part: string } }).extra.part)).toEqual([
      'audio-row',
      'tags',
    ])
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('a failed song insert removes the cover it just uploaded', async () => {
    mocks.songError = { message: 'dup' }
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 10))
    type('Spotify', SPOTIFY)
    click('upload.next_btn')
    vi.spyOn(Date, 'now').mockReturnValue(NOW)
    await submitAndSettle()
    const uploaded = callOf('song-covers', 'upload')!.payload
    expect(callOf('song-covers', 'remove')!.payload).toEqual([uploaded])
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelsong failed: dup')
  })

  it('a failed cover cleanup is reported, the insert error still shown', async () => {
    mocks.songError = { message: 'dup' }
    mocks.removeError = { message: 'denied' }
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 10))
    type('Spotify', SPOTIFY)
    click('upload.next_btn')
    await submitAndSettle()
    expect(mocks.capture).toHaveBeenCalledWith({ message: 'denied' }, expect.objectContaining({ extra: { part: 'cover-cleanup' } }))
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelsong failed: dup')
  })

  it('no cleanup when the cover upload itself failed or there was no cover', async () => {
    mocks.songError = { message: 'dup' }
    renderForm()
    toReview()
    await submitAndSettle()
    expect(storageCalls()).toHaveLength(0)
  })

  it('a non-Error throw shows the generic message', async () => {
    mocks.profileThrow = 'boom'
    renderForm()
    toReview()
    await submitAndSettle()
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_unexpected')
  })

  it('while submitting the button is disabled and shows the submitting label', async () => {
    let release = () => {}
    mocks.profileGate = new Promise<void>((r) => { release = r })
    renderForm()
    toReview()
    click('upload.submit_btn')
    await waitFor(() => expect(btn('upload.submitting').disabled).toBe(true))
    release()
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/songs/song-1'))
    expect(btn('upload.submit_btn').disabled).toBe(false)
  })

  it('English locale redirects to the /en song page', async () => {
    mocks.locale = 'en'
    renderForm()
    toReview()
    await submitAndSettle()
    expect(mocks.push).toHaveBeenCalledWith('/en/songs/song-1')
  })

  // ─── v0.11.95 — kinds of upload + playable links ──────────────

  const pickKind = (value: string) =>
    fireEvent.click(kindRadios().find((r) => r.value === value)!)

  it('lyrics only: lyrics required, no audio asked, links ignored, type fixed', async () => {
    renderForm()
    // Links typed while still a "song" must not be saved for lyrics.
    type(/upload.field_title_short/, 'מילים')
    click('upload.next_btn')
    type('Spotify', SPOTIFY)
    click('upload.back_btn')
    pickKind('lyrics')
    expect(screen.queryByLabelText('upload.field_song_type_short')).toBeNull()
    expect(btn('upload.next_btn').disabled).toBe(true)
    expect(screen.getByText('upload.need_lyrics')).toBeTruthy()
    expect(field(/upload.field_lyrics_short/).getAttribute('aria-required')).toBe('true')
    type(/upload.field_lyrics_short/, 'שורה ראשונה\nשורה שנייה')
    click('upload.next_btn')
    expect(screen.getByText('upload.lyrics_kind_media_note')).toBeTruthy()
    expect(screen.queryByLabelText('audio input 20')).toBeNull()
    expect(screen.queryByLabelText('YouTube')).toBeNull()
    expect(field('upload.cover_input_aria')).toBeTruthy()
    click('upload.next_btn')
    const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(row('upload.review_kind')).toBe('upload.kind_lyrics')
    expect(screen.queryByText('upload.review_audio')).toBeNull()
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toEqual({
      ...DEFAULT_SONG,
      title: 'מילים',
      lyrics: 'שורה ראשונה\nשורה שנייה',
      song_type: 'lyrics_only',
      spotify_url: null,
    })
    expect(mocks.push).toHaveBeenCalledWith('/songs/song-1')
  })

  it('switching back from lyrics restores a recording type', () => {
    renderForm()
    pickKind('lyrics')
    pickKind('song')
    expect((field('upload.field_song_type_short') as unknown as HTMLSelectElement).value).toBe('complete_song')
  })

  it('a song needs at least one playable source to continue', () => {
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    const next = btn('upload.next_btn')
    expect(next.disabled).toBe(true)
    const hint = screen.getByText('upload.need_source')
    expect(next.getAttribute('aria-describedby')).toBe(hint.id)
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    expect(btn('upload.next_btn').disabled).toBe(false)
  })

  it.each([
    ['YouTube', 'https://www.youtube.com/playlist?list=PL1', 'links.youtube_playlist'],
    ['Spotify', 'https://spotify.link/abc', 'links.spotify_short'],
    ['Spotify', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'links.wrong_site_spotify'],
    [/upload.suno_page_field/, 'https://suno.com/s/AbC', 'links.suno_short'],
  ])('a link that will not play is blocked with what to do: %s', (label, value, message) => {
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    type(label, value)
    const input = field(label)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe(message)
    expect(btn('upload.next_btn').disabled).toBe(true)
    expect(screen.getByText('links.fix_before_next')).toBeTruthy()
    // Clearing the bad link lets the song through (the audio plays).
    type(label, '')
    expect(btn('upload.next_btn').disabled).toBe(false)
  })

  it('a YouTube video whose owner blocked embedding is refused', async () => {
    mocks.embedStatus = 'blocked'
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    type('YouTube', `https://youtu.be/${YT}`)
    expect(screen.getByText('links.youtube_checking')).toBeTruthy()
    expect(btn('upload.next_btn').disabled).toBe(true)
    await waitFor(() => expect(screen.getByText('links.youtube_not_embeddable')).toBeTruthy())
    expect(btn('upload.next_btn').disabled).toBe(true)
    expect(fetch).toHaveBeenCalledWith(`/api/media-check?youtube=${YT}`)
  })

  it('when the YouTube check cannot answer, the link is let through', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    type('YouTube', `https://youtu.be/${YT}`)
    await waitFor(() => expect(btn('upload.next_btn').disabled).toBe(false))
  })

  describe('a version of someone else\'s lyrics (m023)', () => {
    const SOURCE = {
      id: UUID,
      title: 'שיר של כותבת',
      lyrics: 'בית ראשון\nבית שני\nבית שלישי',
      lyrics_lang: 'he',
      writer: { username: 'dana', display_name: 'דנה' },
    }

    it('is hidden until m023 has run', async () => {
      renderForm()
      await waitFor(() => expect(callOf('songs', 'select')?.select).toBe('lyrics_source_song_id'))
      expect(kindRadios()).toHaveLength(2)
    })

    it('pick the lyrics, upload a version: lyrics come from the source, writer credited', async () => {
      mocks.lyricsColumn = true
      mocks.lyricsSearch = [SOURCE]
      renderForm()
      await waitFor(() => expect(kindRadios()).toHaveLength(3))
      pickKind('lyrics_version')
      expect(screen.queryByLabelText(/upload.field_lyrics_short/)).toBeNull()
      type(/upload.field_title_short/, 'הגרסה שלי')
      expect(btn('upload.next_btn').disabled).toBe(true)
      expect(screen.getByText('upload.need_lyrics_source')).toBeTruthy()

      fireEvent.change(screen.getByLabelText(/upload.lyrics_source_label/), { target: { value: 'שיר' } })
      const result = await screen.findByRole('button', { name: /שיר של כותבת/ })
      const search = mocks.calls.find((c) => c.table === 'songs' && c.select?.includes('writer:owner_id'))!
      expect(search.eqs).toEqual(
        expect.arrayContaining([['is_public', true], ['is:lyrics_source_song_id', null], ['ilike:title', '%שיר%']]),
      )
      expect(result.textContent).toContain('בית ראשון / בית שני')
      fireEvent.click(result)
      expect(screen.getByText('upload.lyrics_source_by')).toBeTruthy()
      expect(screen.getByText('upload.lyrics_source_note')).toBeTruthy()

      click('upload.next_btn')
      type('Spotify', SPOTIFY)
      click('upload.next_btn')
      const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
      expect(row('upload.review_kind')).toBe('upload.kind_lyrics_version')
      expect(row('upload.review_lyrics_source')).toBe('שיר של כותבת · דנה')
      await submitAndSettle()
      expect(callOf('songs', 'insert')!.payload).toEqual({
        ...DEFAULT_SONG,
        title: 'הגרסה שלי',
        lyrics: '',
        lyrics_lang: null,
        lyrics_source_song_id: UUID,
      })
    })

    it('a pasted song link finds that song by id', async () => {
      mocks.lyricsColumn = true
      mocks.lyricsSearch = [SOURCE]
      renderForm()
      await waitFor(() => expect(kindRadios()).toHaveLength(3))
      pickKind('lyrics_version')
      fireEvent.change(screen.getByLabelText(/upload.lyrics_source_label/), {
        target: { value: `https://gather-songs.com/songs/${UUID}` },
      })
      await screen.findByRole('button', { name: /שיר של כותבת/ })
      const byId = mocks.calls.find((c) => c.table === 'songs' && c.eqs.some(([k]) => k === 'id'))!
      expect(byId.eqs).toEqual([['id', UUID]])
    })
  })

  // v0.11.133 (CV-2) — the owner picks the generated cover (m031 / OT-18).
  describe('the cover picker', () => {
    const DRAFT = '5f0c3a1e-9b2d-4c7e-8a6f-1d2e3f4a5b6c'
    afterEach(() => { vi.restoreAllMocks() })

    it('is not there before m031: the payload has no id and no cover columns', async () => {
      renderForm()
      type(/upload.field_title_short/, 'שיר חדש')
      click('upload.next_btn')
      expect(screen.queryByText('cover.picker_title')).toBeNull()
      type('Spotify', SPOTIFY)
      click('upload.next_btn')
      await submitAndSettle()
      expect(callOf('songs', 'insert')!.payload).toEqual(DEFAULT_SONG)
    })

    it('after m031: the chosen style is saved with the id the preview used', async () => {
      vi.spyOn(crypto, 'randomUUID').mockReturnValue(DRAFT as `${string}-${string}-${string}-${string}-${string}`)
      render(<UploadSongForm userId={USER} coverPicker />)
      type(/upload.field_title_short/, 'שיר חדש')
      click('upload.next_btn')
      expect(screen.getByText('cover.picker_title')).toBeTruthy()
      fireEvent.click(screen.getByRole('radio', { name: /cover\.style\.vu/ }))
      fireEvent.click(screen.getByRole('button', { name: 'cover.shuffle_aria' }))
      type('Spotify', SPOTIFY)
      click('upload.next_btn')
      await submitAndSettle()
      expect(callOf('songs', 'insert')!.payload).toEqual({ ...DEFAULT_SONG, id: DRAFT, cover_style: 'vu', cover_variant: 1 })
    })

    it('after m031 without a choice: saved as automatic', async () => {
      vi.spyOn(crypto, 'randomUUID').mockReturnValue(DRAFT as `${string}-${string}-${string}-${string}-${string}`)
      render(<UploadSongForm userId={USER} coverPicker />)
      toReview()
      await submitAndSettle()
      expect(callOf('songs', 'insert')!.payload).toEqual({ ...DEFAULT_SONG, id: DRAFT, cover_style: null, cover_variant: 0 })
    })
  })

  // ─── v0.11.135 (m032) — no room for the files ─────────────
  it('no room for the cover + audio: the member is told, nothing is uploaded or written', async () => {
    mocks.room = false
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('upload.cover_input_aria', fileOf('c.png', 'image/png', 1000))
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 4000))
    click('upload.next_btn')
    await submitAndSettle()
    expect(mocks.rpcCalls).toEqual([['storage_room', { p_bytes: 5000 }]])
    expect(screen.getByText('storage.full')).toBeTruthy()
    expect(storageCalls()).toEqual([])
    expect(dbWrites()).toEqual([])
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('room for the files: no message, the upload goes on', async () => {
    mocks.room = true
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    click('upload.next_btn')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 4000))
    click('upload.next_btn')
    await submitAndSettle()
    expect(mocks.rpcCalls).toEqual([['storage_room', { p_bytes: 4000 }]])
    expect(screen.queryByText('storage.full')).toBeNull()
    expect(storageCalls().map((c) => c.table)).toEqual(['song-files'])
  })

  it('links only (no files): storage is not asked at all', async () => {
    mocks.room = false
    renderForm()
    toReview()
    await submitAndSettle()
    expect(mocks.rpcCalls).toEqual([])
    expect(screen.queryByText('storage.full')).toBeNull()
    expect(mocks.push).toHaveBeenCalled()
  })
})
