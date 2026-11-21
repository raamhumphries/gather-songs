/**
 * src/test/listening-mode.render.test.tsx  (v0.11.97)
 *
 * Behaviour lock for `<ListeningMode>` (the sticky "radio" player on
 * /songs), written BEFORE the C-7 split and run unchanged after it.
 * Pins:
 *
 *   - the compact strip: cover / placeholder, title links, creator,
 *     genre, readiness, source badge, the empty-state messages
 *   - the queue: built from the filtered pool in shuffle order, kept
 *     with the playing song first; next / prev (wrap-around; prev after
 *     3 s restarts the track); reshuffle keeps the head; advance on end
 *     and on resolve errors
 *   - play / pause, "user interacted" after a started play, disabled
 *     states, the play counter
 *   - the error toast (3 s), lyrics panel, expand / close, progress bar
 *     + seek, Spotify / YouTube mounts and the video toggle
 *   - the props handed to <ListeningModePanel> and its callbacks
 *
 * The media controller, the pool and the resolver are fakes driven by
 * `mocks`; `t` returns the key.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import type { ReactNode } from 'react'

type Song = Record<string, unknown> & { id: string }

const mocks = vi.hoisted(() => ({
  pool: { currentPool: [] as Song[], loadingSource: false, sourceError: null as string | null },
  poolInput: null as unknown,
  resolved: null as unknown,
  resolving: false,
  advanceOnError: null as null | (() => void),
  ctrl: {
    play: vi.fn(async () => true),
    pause: vi.fn(),
    seek: vi.fn(),
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    isLoading: false,
  },
  ctrlOpts: null as null | Record<string, unknown>,
  panelProps: null as null | Record<string, unknown>,
  shuffle: (a: unknown[]) => a.slice(),
  record: vi.fn(),
}))

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/lib/sb/client', () => ({ createClient: () => ({ marker: 'sb' }) }))
vi.mock('@/lib/playCount', () => ({ recordSongPlay: mocks.record, sessionStorageOrNull: () => null }))
vi.mock('@/lib/utils', async (orig) => ({
  ...(await orig<typeof import('@/lib/utils')>()),
  shuffle: (a: unknown[]) => mocks.shuffle(a),
}))
vi.mock('@/c/ui/LLink', () => ({
  LLink: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}))
vi.mock('@/c/ui/ResultsAnnouncer', () => ({
  ResultsAnnouncer: ({ count }: { count: number }) => <div data-testid="announcer">{count}</div>,
}))
vi.mock('@/c/sng/useListeningPool', () => ({
  useListeningPool: (input: unknown) => { mocks.poolInput = input; return mocks.pool },
}))
vi.mock('@/c/sng/useResolvedSource', () => ({
  useResolvedSource: ({ advanceOnError }: { advanceOnError: () => void }) => {
    mocks.advanceOnError = advanceOnError
    return { resolvedSource: mocks.resolved, resolving: mocks.resolving }
  },
}))
vi.mock('@/lib/media/useMediaController', () => ({
  useMediaController: (_src: unknown, opts: Record<string, unknown>) => { mocks.ctrlOpts = opts; return mocks.ctrl },
}))
vi.mock('@/c/sng/ListeningModePanel', () => ({
  ListeningModePanel: (props: Record<string, unknown>) => { mocks.panelProps = props; return <div data-testid="panel" /> },
}))

import { ListeningMode } from '@/c/sng/ListeningMode'
import { localizeReadiness } from '@/lib/constants'

const song = (id: string, extra: Partial<Song> = {}): Song => ({
  id,
  title: `שיר ${id}`,
  genre: 'פופ',
  readiness: 'demo',
  cover_url: null,
  lyrics: null,
  lyrics_lang: null,
  profiles: { display_name: `יוצר ${id}`, username: `u${id}` },
  ...extra,
})

const native = { driver: 'native', sourceLabel: 'MP3' }
const onClose = vi.fn()

function renderMode(opts: { guest?: boolean } = {}) {
  return render(<ListeningMode initialSongs={[] as never} currentUserId={opts.guest ? undefined : 'me'} onClose={onClose} />)
}
const btn = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement
const title = () => screen.queryByRole('link', { name: /^שיר / })?.textContent ?? null

describe('<ListeningMode> behaviour lock (C-7)', () => {
  beforeEach(() => {
    mocks.pool = { currentPool: [song('1'), song('2'), song('3')], loadingSource: false, sourceError: null }
    mocks.resolved = native
    mocks.resolving = false
    mocks.ctrl = {
      play: vi.fn(async () => true), pause: vi.fn(), seek: vi.fn(),
      isPlaying: false, currentTime: 0, duration: 0, isLoading: false,
    }
    mocks.shuffle = (a) => a.slice()
    mocks.record.mockClear()
    onClose.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('compact strip: region, hidden audio, track info, badge, placeholder cover', () => {
    const { container } = renderMode()
    expect(screen.getByRole('region', { name: 'listening.mode_aria' })).toBeTruthy()
    expect(container.querySelector('audio')?.getAttribute('preload')).toBe('metadata')
    expect(title()).toBe('שיר 1')
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/songs/1', '/songs/1'])
    expect(screen.getByRole('link', { name: 'listening.open_song_title' })).toBeTruthy()
    expect(screen.getByText('יוצר 1')).toBeTruthy()
    expect(screen.getByText('פופ')).toBeTruthy()
    expect(screen.getByText(localizeReadiness('demo' as never, 'he'))).toBeTruthy()
    expect(screen.getByText('MP3').getAttribute('title')).toBeTruthy()
    // v0.11.132 — no uploaded cover → the song's generated cover (an SVG
    // data URI), not an empty placeholder.
    const imgs = container.querySelectorAll('img')
    expect(imgs.length).toBe(1)
    expect(imgs[0].hasAttribute('data-song-cover')).toBe(true)
    expect(imgs[0].getAttribute('src')?.startsWith('data:image/svg+xml,')).toBe(true)
    expect(screen.getByTestId('announcer').textContent).toBe('3')
  })

  it('cover image and creator fallback', () => {
    mocks.pool.currentPool = [song('1', { cover_url: 'https://cdn.test/c.jpg', profiles: null, genre: null, readiness: null })]
    const { container } = renderMode()
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/c.jpg')
    expect(screen.getByText('listening.creator_fallback')).toBeTruthy()
  })

  it.each([
    [{ loadingSource: true }, false, 'listening.loading_library'],
    [{}, true, 'listening.preparing_song'],
    [{ sourceError: 'boom' }, false, 'boom'],
    [{}, false, 'listening.no_song'],
  ])('empty queue message %#', (pool, resolving, text) => {
    mocks.pool = { currentPool: [], loadingSource: false, sourceError: null, ...pool }
    mocks.resolving = resolving
    mocks.resolved = null
    renderMode()
    expect(screen.getByText(text)).toBeTruthy()
    expect(btn('listening.prev_aria').disabled).toBe(true)
    expect(btn('listening.next_aria').disabled).toBe(true)
    expect(btn('listening.shuffle_aria').disabled).toBe(true)
    expect(mocks.panelProps!.emptyMessage).toBeTruthy()
  })

  it('next / prev wrap around; prev after 3 s restarts the track', () => {
    const { rerender } = renderMode()
    fireEvent.click(btn('listening.next_aria'))
    expect(title()).toBe('שיר 2')
    fireEvent.click(btn('listening.next_aria'))
    fireEvent.click(btn('listening.next_aria'))
    expect(title()).toBe('שיר 1')
    fireEvent.click(btn('listening.prev_aria'))
    expect(title()).toBe('שיר 3')
    mocks.ctrl = { ...mocks.ctrl, currentTime: 4 }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    fireEvent.click(btn('listening.prev_aria'))
    expect(mocks.ctrl.seek).toHaveBeenCalledWith(0)
    expect(title()).toBe('שיר 3')
  })

  it('advances on end and on a resolve error', () => {
    renderMode()
    act(() => { (mocks.ctrlOpts!.onEnded as () => void)() })
    expect(title()).toBe('שיר 2')
    act(() => { mocks.advanceOnError!() })
    expect(title()).toBe('שיר 3')
  })

  it('queue follows shuffle order; reshuffle keeps the playing song first', () => {
    mocks.shuffle = (a) => a.slice().reverse()
    renderMode()
    expect(title()).toBe('שיר 3')
    fireEvent.click(btn('listening.shuffle_aria'))
    expect(title()).toBe('שיר 3')
    fireEvent.click(btn('listening.next_aria'))
    // [3, 2, 1] → reshuffle tail reversed → [3, 1, 2]
    expect(title()).toBe('שיר 1')
  })

  it('play: starts, then the controller is told the user interacted; pause when playing', async () => {
    renderMode()
    expect(mocks.ctrlOpts!.hasUserInteracted).toBe(false)
    expect(mocks.ctrlOpts!.volume).toBe(0.8)
    expect(mocks.ctrlOpts!.muted).toBe(false)
    const play = btn('listening.play_aria')
    expect(play.disabled).toBe(false)
    await act(async () => { fireEvent.click(play) })
    expect(mocks.ctrl.play).toHaveBeenCalledTimes(1)
    expect(mocks.ctrlOpts!.hasUserInteracted).toBe(true)
  })

  it('a play that did not start keeps hasUserInteracted false', async () => {
    mocks.ctrl.play = vi.fn(async () => false)
    renderMode()
    await act(async () => { fireEvent.click(btn('listening.play_aria')) })
    expect(mocks.ctrlOpts!.hasUserInteracted).toBe(false)
  })

  it('while playing: pause button, play counted', () => {
    mocks.ctrl = { ...mocks.ctrl, isPlaying: true }
    renderMode()
    fireEvent.click(btn('listening.pause_aria'))
    expect(mocks.ctrl.pause).toHaveBeenCalled()
    expect(mocks.record).toHaveBeenCalledWith({ marker: 'sb' }, null, '1')
  })

  it('the play button is disabled with a spinner while resolving and nothing plays', () => {
    mocks.resolved = null
    mocks.resolving = true
    renderMode()
    expect(btn('listening.play_aria').disabled).toBe(true)
    expect(btn('listening.play_aria').querySelector('.animate-spin')).toBeTruthy()
  })

  it('error toast shows and clears after 3 s', () => {
    vi.useFakeTimers()
    renderMode()
    act(() => { (mocks.ctrlOpts!.onError as (m: string) => void)('לא התנגן') })
    expect(screen.getByRole('status').textContent).toBe('לא התנגן')
    act(() => { vi.advanceTimersByTime(3000) })
    expect(screen.queryByText('לא התנגן')).toBeNull()
  })

  it('media error messages are localized', () => {
    renderMode()
    expect(mocks.ctrlOpts!.errorMessages).toEqual({
      notReady: 'media.err_not_ready',
      noAudioUrl: 'media.err_no_audio_url',
      youtubeUnavailable: 'media.err_youtube_unavail',
      youtubeLoadFailed: 'media.err_youtube_load',
      spotifyUnavailable: 'media.err_spotify_unavail',
      spotifyLoadFailed: 'media.err_spotify_load',
      audioFileFailed: 'media.err_audio_file',
    })
  })

  it('lyrics panel: toggle, lyrics or empty state', () => {
    mocks.pool.currentPool = [song('1', { lyrics: 'בית ראשון\n\nבית שני' }), song('2')]
    renderMode()
    const toggle = btn('listening.lyrics_show_aria')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(toggle)
    expect(btn('listening.lyrics_hide_aria').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/בית ראשון/)).toBeTruthy()
    fireEvent.click(btn('listening.next_aria'))
    expect(screen.getByText('listening.lyrics_empty')).toBeTruthy()
    fireEvent.click(btn('listening.lyrics_hide_aria'))
    expect(screen.queryByText('listening.lyrics_empty')).toBeNull()
  })

  it('expand / minimize hides the panel; close calls onClose', () => {
    renderMode()
    expect(screen.getByTestId('panel')).toBeTruthy()
    const toggle = btn('listening.minimize_aria')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(toggle)
    expect(screen.queryByTestId('panel')).toBeNull()
    expect(btn('listening.expand_aria').getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(btn('listening.close_aria'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('progress bar: times, seek; hidden for Spotify (with its notice)', () => {
    mocks.ctrl = { ...mocks.ctrl, currentTime: 65.7, duration: 200.2 }
    const { rerender, container } = renderMode()
    const range = screen.getByLabelText('listening.position_aria') as HTMLInputElement
    expect(range.max).toBe('200.2')
    expect(screen.getByText('1:05')).toBeTruthy()
    expect(screen.getByText('3:20')).toBeTruthy()
    fireEvent.change(range, { target: { value: '30' } })
    expect(mocks.ctrl.seek).toHaveBeenCalledWith(30)
    mocks.resolved = { driver: 'spotify', sourceLabel: 'Spotify' }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    expect(screen.queryByLabelText('listening.position_aria')).toBeNull()
    expect(screen.getByRole('note')).toBeTruthy()
    const spotifyMount = screen.getByLabelText('listening.spotify_player_aria')
    expect(spotifyMount.className).toContain('rounded-xl')
    expect(container.querySelectorAll('[aria-hidden="true"][style*="-9999"]')).toHaveLength(1)
  })

  it('embeds stay mounted offscreen; YouTube video toggle', () => {
    const { rerender } = renderMode()
    const yt = screen.getByLabelText('listening.youtube_player_aria')
    const sp = screen.getByLabelText('listening.spotify_player_aria')
    expect((yt.parentElement as HTMLElement).style.left).toBe('-9999px')
    expect((sp.parentElement as HTMLElement).style.left).toBe('-9999px')
    expect(screen.queryByText('listening.video_show_btn')).toBeNull()
    mocks.resolved = { driver: 'youtube', sourceLabel: 'YouTube' }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    const toggle = screen.getByRole('button', { name: /listening.video_show_btn/ })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    // Same node: the mount is never re-created.
    expect(screen.getByLabelText('listening.youtube_player_aria')).toBe(yt)
    fireEvent.click(toggle)
    expect((yt.parentElement as HTMLElement).style.left).toBe('')
    expect(yt.style.width).toBe('240px')
    expect(screen.getByRole('button', { name: /listening.video_hide_btn/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('panel handoff: props and callbacks (filters rebuild the queue)', () => {
    mocks.pool.currentPool = [song('1'), song('2', { genre: 'רוק' }), song('3', { readiness: 'ready' })]
    renderMode({ guest: true })
    const p = mocks.panelProps!
    // v0.11.108 — + 'creatorName' (undefined here; see the last describe).
    expect(Object.keys(p).sort()).toEqual([
      'creatorName', 'currentIndex', 'currentSong', 'emptyMessage', 'filtersOpen', 'genreFilter', 'isGuest', 'loadingSource',
      'muted', 'onFiltersOpenChange', 'onGenreFilterChange', 'onMutedToggle', 'onReadinessFilterChange',
      'onSourceChange', 'onVolumeChange', 'personalSourceBlocked', 'readinessFilter', 'songCount', 'source',
      'sourceError', 'volume',
    ])
    expect(p).toMatchObject({ source: 'current', isGuest: true, personalSourceBlocked: false, songCount: 3, currentIndex: 0, filtersOpen: false })
    expect((mocks.poolInput as { source: string; fallbackErrorMessage: string }).fallbackErrorMessage).toBe('listening.err_load')

    act(() => { (p.onGenreFilterChange as (g: string) => void)('רוק') })
    expect(title()).toBe('שיר 2')
    expect(screen.getByTestId('announcer').textContent).toBe('1')
    act(() => { (mocks.panelProps!.onGenreFilterChange as (g: string) => void)('') })
    act(() => { (mocks.panelProps!.onReadinessFilterChange as (r: string) => void)('ready') })
    expect(title()).toBe('שיר 3')

    act(() => { (mocks.panelProps!.onVolumeChange as (v: number) => void)(0.3) })
    act(() => { (mocks.panelProps!.onMutedToggle as () => void)() })
    expect(mocks.ctrlOpts).toMatchObject({ volume: 0.3, muted: true })
    act(() => { (mocks.panelProps!.onFiltersOpenChange as (o: boolean) => void)(true) })
    expect(mocks.panelProps!.filtersOpen).toBe(true)

    act(() => { (mocks.panelProps!.onSourceChange as (s: string) => void)('saves') })
    expect(mocks.panelProps).toMatchObject({ source: 'saves', personalSourceBlocked: true })
    expect((mocks.poolInput as { source: string }).source).toBe('saves')
  })

  it('the playing song stays first when the pool changes', () => {
    renderMode()
    fireEvent.click(btn('listening.next_aria'))
    expect(title()).toBe('שיר 2')
    act(() => { (mocks.panelProps!.onReadinessFilterChange as (r: string) => void)('demo') })
    expect(title()).toBe('שיר 2')
    expect(mocks.panelProps!.currentIndex).toBe(0)
  })
})

// v0.11.108 (§0.11.108-B) — on a creator's profile the queue is that
// creator's songs only; the panel gets the name and the empty message
// talks about the creator, not the discovery filter.
describe('<ListeningMode creatorName>', () => {
  beforeEach(() => {
    mocks.resolved = native
    mocks.resolving = false
  })

  it('hands the creator to the panel and keeps the "current" source', () => {
    mocks.pool = { currentPool: [song('1')], loadingSource: false, sourceError: null }
    render(<ListeningMode initialSongs={[] as never} currentUserId={undefined} onClose={onClose} creatorName="נועה" />)
    expect(mocks.panelProps).toMatchObject({ creatorName: 'נועה', source: 'current', personalSourceBlocked: false })
    expect((mocks.poolInput as { source: string }).source).toBe('current')
  })

  it('empty queue → the creator message', () => {
    mocks.pool = { currentPool: [], loadingSource: false, sourceError: null }
    mocks.resolved = null
    render(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} creatorName="נועה" />)
    expect(mocks.panelProps!.emptyMessage).toBe('listening.creator_empty')
  })
})

// v0.11.109 (§0.11.109-A) — when every song fails (YouTube blocked,
// offline) the player used to skip round the queue forever.
describe('<ListeningMode> stops after a full lap of failures', () => {
  beforeEach(() => {
    mocks.pool = { currentPool: [song('1'), song('2'), song('3')], loadingSource: false, sourceError: null }
    mocks.resolved = native
    mocks.resolving = false
    mocks.ctrl = {
      play: vi.fn(async () => true), pause: vi.fn(), seek: vi.fn(),
      isPlaying: false, currentTime: 0, duration: 0, isLoading: false,
    }
    mocks.shuffle = (a) => a.slice()
  })
  const fail = () => act(() => { (mocks.ctrlOpts!.onEnded as () => void)() })

  it('three songs that never play → stop on the third, with a message', () => {
    renderMode()
    fail()
    act(() => { mocks.advanceOnError!() })
    expect(title()).toBe('שיר 3')
    expect(screen.queryByRole('alert')).toBeNull()
    fail()
    expect(title()).toBe('שיר 3')
    expect(screen.getByRole('alert').textContent).toBe('listening.all_failed')
    fail()
    expect(title()).toBe('שיר 3')
  })

  it('"next" clears the message and counts again', () => {
    renderMode()
    fail(); fail(); fail()
    fireEvent.click(btn('listening.next_aria'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(title()).toBe('שיר 1')
    fail()
    expect(title()).toBe('שיר 2')
  })

  it('a song that played moves on normally, and resets the count', () => {
    const { rerender } = renderMode()
    fail(); fail()
    expect(title()).toBe('שיר 3')
    mocks.ctrl = { ...mocks.ctrl, isPlaying: true }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    mocks.ctrl = { ...mocks.ctrl, isPlaying: false }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    fail()
    expect(title()).toBe('שיר 1')
    fail()
    expect(title()).toBe('שיר 2')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('one song that ends normally is not a failure', () => {
    mocks.pool.currentPool = [song('1')]
    const { rerender } = renderMode()
    mocks.ctrl = { ...mocks.ctrl, isPlaying: true }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    mocks.ctrl = { ...mocks.ctrl, isPlaying: false }
    rerender(<ListeningMode initialSongs={[] as never} currentUserId="me" onClose={onClose} />)
    fail()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
