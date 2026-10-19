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
  push: vi.fn(),
  locale: 'he' as 'he' | 'en',
}))

vi.mock('@/lib/sb/client', () => {
  function from(table: string) {
    const call: RecordedCall = { kind: 'db', table, op: '', eqs: [] }
    const finish = async (): Promise<unknown> => {
      if (table === 'profiles' && call.op === 'select') {
        if (mocks.profileGate) await mocks.profileGate
        if (mocks.profileThrow !== undefined) throw mocks.profileThrow
        return { data: mocks.profile, error: null }
      }
      if (table === 'profiles' && call.op === 'upsert') return { error: mocks.upsertError }
      if (table === 'songs') return { data: mocks.song, error: mocks.songError }
      return { error: null }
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
      getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${bucket}/${path}` } }),
    }),
  }
  const client = { from, storage }
  return { createClient: () => client }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
  usePathname: () => '/songs/new',
}))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('@/i18n/I18nProvider', () => {
  const templates: Record<string, string> = {
    'upload.err_audio_too_big': 'audio too big {mb}',
    'upload.err_profile_create': 'profile failed: {message}',
    'upload.err_cover_upload': 'cover failed: {message}',
    'upload.err_song_create': 'song failed: {message}',
    'upload.tag_remove_aria': 'remove {tag}',
    'upload.audio_upload_hint': 'audio hint {mb}',
    'upload.audio_input_aria': 'audio input {mb}',
  }
  return {
    useTranslation: () => ({ t: (key: string) => templates[key] ?? key, locale: mocks.locale }),
  }
})

import { UploadSongForm } from '@/c/sng/UploadSongForm'

const USER = 'user-1234567890'
const NOW = 1_700_000_000_000

const dbWrites = () => mocks.calls.filter((c) => c.kind === 'db' && c.op !== 'select')
const storageCalls = () => mocks.calls.filter((c) => c.kind === 'storage')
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

function renderForm() {
  return render(<UploadSongForm userId={USER} />)
}

/** Fill the title and walk to step 3. */
function toReview(title = 'שיר חדש') {
  type(/upload.field_title_short/, title)
  click('upload.next_btn')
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
  youtube_url: '',
  spotify_url: '',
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
    mocks.locale = 'he'
    URL.createObjectURL = vi.fn(() => 'blob:cover-preview')
  })
  afterEach(() => {
    vi.restoreAllMocks()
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
    expect(Array.from(songType.options).map((o) => o.value)).toEqual(Object.keys(SONG_TYPE_LABELS))
    const genre = field('upload.field_genre_short') as unknown as HTMLSelectElement
    expect(genre.value).toBe('')
    expect(Array.from(genre.options).map((o) => o.value)).toEqual(['', ...GENRES])
    const readiness = field('upload.field_readiness_short') as unknown as HTMLSelectElement
    expect(readiness.value).toBe('draft')
    expect(Array.from(readiness.options).map((o) => o.value)).toEqual(Object.keys(READINESS_LABELS))
    const contract = field('upload.field_contract_short') as unknown as HTMLSelectElement
    expect(contract.value).toBe('A')
    expect(Array.from(contract.options).map((o) => o.value)).toEqual(Object.keys(CONTRACT_LABELS))

    expect(field('upload.field_tags_short').placeholder).toBe('upload.tag_add_ph')
    const toggle = field('upload.toggle_public')
    expect(toggle.type).toBe('checkbox')
    expect(toggle.checked).toBe(true)
    // Step indicator: three numbered buttons.
    expect(screen.getAllByRole('button').slice(0, 3).map((b) => b.textContent)).toEqual(['1', '2', '3'])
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

  it('step 2 renders media + link fields; back/next keep values; indicator only goes back', () => {
    renderForm()
    // Indicator cannot jump forward from step 1.
    fireEvent.click(screen.getByRole('button', { name: '3' }))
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

    type('YouTube', 'https://youtu.be/x')
    click('upload.back_btn')
    expect(field(/upload.field_title_short/).value).toBe('שם')
    click('upload.next_btn')
    expect(field('YouTube').value).toBe('https://youtu.be/x')
    click('upload.next_btn')
    expect(screen.getByRole('heading', { name: 'upload.step3_heading' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(screen.getByRole('heading', { name: 'upload.step1_heading' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '2' }))
    expect(screen.getByRole('heading', { name: 'upload.step1_heading' })).toBeTruthy()
  })

  it('cover: rejects > 5MB and non-images; a valid image shows a preview (error stays)', () => {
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
    // Unlike audio, a valid cover does NOT clear a previous error.
    expect(screen.getByRole('alert').textContent).toBe('upload.error_labelupload.err_cover_not_image')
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
    fireEvent.change(field('upload.field_song_type_short'), { target: { value: 'lyrics_only' } })
    fireEvent.change(field('upload.field_genre_short'), { target: { value: GENRES[1] } })
    fireEvent.change(field('upload.field_readiness_short'), { target: { value: 'ready' } })
    fireEvent.change(field('upload.field_contract_short'), { target: { value: 'B' } })
    fireEvent.click(field('upload.toggle_public'))
    click('upload.next_btn')
    pick('audio input 20', fileOf('demo.wav', 'audio/wav', 100))
    click('upload.next_btn')
    const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(row('upload.review_name')).toBe('שיר')
    expect(row('upload.review_type')).toBe(localizeSongType('lyrics_only', 'he'))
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

  it('minimal submit: profile check, exact songs payload, no uploads/tags, redirect', async () => {
    renderForm()
    toReview()
    await submitAndSettle()
    expect(mocks.calls.map((c) => `${c.kind}:${c.table}:${c.op}`)).toEqual([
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
    type('YouTube', ' https://youtu.be/x ')
    type('Spotify', 'https://open.spotify.com/track/1')
    type(/upload.suno_page_field/, '  https://suno.com/song/abc  ')
    type(
      /upload.suno_embed_field/,
      '<iframe src="https://suno.com/embed/abc" width="760" height="240"></iframe>',
    )
    click('upload.next_btn')

    vi.spyOn(Date, 'now').mockReturnValue(NOW)
    await submitAndSettle()

    expect(mocks.calls.map((c) => `${c.kind}:${c.table}:${c.op}`)).toEqual([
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
      title: '  שיר מלא ',
      description: 'תיאור',
      lyrics: 'בית א',
      lyrics_lang: 'he',
      genre: GENRES[0],
      youtube_url: ' https://youtu.be/x ',
      spotify_url: 'https://open.spotify.com/track/1',
      suno_url: 'https://suno.com/song/abc',
      suno_embed_url: 'https://suno.com/embed/abc',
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
    type(/upload.suno_embed_field/, '  https://suno.com/embed/xyz  ')
    click('upload.next_btn')
    await submitAndSettle()
    expect(callOf('songs', 'insert')!.payload).toMatchObject({
      suno_url: null,
      suno_embed_url: 'https://suno.com/embed/xyz',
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

  it('audio upload failure is non-fatal: no song_files row, tags still saved, redirect', async () => {
    mocks.uploadError = { 'song-files': { message: 'too slow' } }
    renderForm()
    type(/upload.field_title_short/, 'שיר')
    type('upload.field_tags_short', 'תג')
    click('upload.tag_add_aria')
    click('upload.next_btn')
    pick('audio input 20', fileOf('a.mp3', 'audio/mpeg', 10))
    click('upload.next_btn')
    await submitAndSettle()
    expect(mocks.calls.map((c) => `${c.kind}:${c.table}:${c.op}`)).toEqual([
      'db:profiles:select',
      'db:songs:insert',
      'storage:song-files:upload',
      'db:song_tags:insert',
    ])
    expect(screen.queryByRole('alert')).toBeNull()
    expect(mocks.push).toHaveBeenCalledWith('/songs/song-1')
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
})
