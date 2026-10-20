/**
 * src/test/song-page.render.test.tsx  (v0.11.92 — song page redesign)
 *
 * The new song page pieces:
 *   - SongVersionsPanel: one link per way to listen (`?v=`), the chosen
 *     one marked, the owner's "add" link, nothing for others when empty.
 *   - SongTabs: tabs pattern (click + keyboard), panels stay mounted.
 *   - KeepListening: chips between "more by" and "similar", one list
 *     alone, nothing when both are empty.
 *   - SongSaveShare: guests get the sign-in link; save / unsave write
 *     song_saves; a failed write shows an alert; share copies the URL.
 *   - SongSidePanel: who sees the message CTA and the team card.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  deleteEqs: vi.fn(),
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: () => ({
      insert: mocks.insert,
      delete: () => {
        const eqs: [string, unknown][] = []
        const builder = {
          eq: (col: string, val: unknown) => {
            eqs.push([col, val])
            if (eqs.length === 2) return Promise.resolve(mocks.deleteEqs(eqs) ?? { error: null })
            return builder
          },
        }
        return builder
      },
    }),
  }),
}))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))
vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}))

import { SongVersionsPanel } from '@/c/sng/page/SongVersionsPanel'
import { SongTabs } from '@/c/sng/page/SongTabs'
import { KeepListening } from '@/c/sng/page/KeepListening'
import { SongSaveShare } from '@/c/sng/page/SongSaveShare'
import { SongSidePanel } from '@/c/sng/page/SongSidePanel'

const t = (key: string) => key

describe('SongVersionsPanel', () => {
  const empty = { audioUrl: null, suno_url: null, suno_embed_url: null, youtube_url: null, spotify_url: null }
  const original = (sources: ('file' | 'youtube')[]) => ({
    id: 'original', kind: 'original' as const, title: null, recordedOn: null, about: null,
    sources: sources.map((kind) => ({ kind })), input: empty, fileId: null, team: [],
  })
  const version = (id: string, title: string, sources: ('file' | 'youtube')[]) => ({
    ...original(sources), id, kind: 'demo' as const, title, recordedOn: '2026-05-01',
  })

  it('one item: links each source with ?v=original&s= and marks the chosen one', () => {
    render(<SongVersionsPanel songId="s1" items={[original(['file', 'youtube'])]} selectedItemId="original" selectedSource="youtube" isOwner={false} view="list" originalDate="2026-01-01" locale="he" t={t} />)
    const file = screen.getByTestId('song-source-file')
    const yt = screen.getByTestId('song-source-youtube')
    expect(file.getAttribute('href')).toBe('/songs/s1?v=original&s=file')
    expect(yt.getAttribute('aria-current')).toBe('true')
    expect(file.getAttribute('aria-current')).toBeNull()
    expect(within(yt).getByText('songpage.source_selected')).toBeTruthy()
    expect(screen.queryByText('songpage.manage_versions')).toBeNull()
  })

  it('uses /en links on the English site', () => {
    render(<SongVersionsPanel songId="s1" items={[original(['file', 'youtube'])]} selectedItemId="original" selectedSource="file" isOwner={false} view="list" originalDate="2026-01-01" locale="en" t={t} />)
    expect(screen.getByTestId('song-source-youtube').getAttribute('href')).toBe('/en/songs/s1?v=original&s=youtube')
  })

  it('several items: one card per version; the chosen one lists its sources', () => {
    render(
      <SongVersionsPanel
        songId="s1"
        items={[original(['file']), version('v1', 'דמו מהבית', ['file', 'youtube']), version('v2', 'רמיקס', [])]}
        selectedItemId="v1"
        selectedSource="file"
        isOwner={false}
        view="list"
        originalDate="2026-01-01"
        locale="he"
        t={t}
      />,
    )
    expect(screen.getByText('songpage.versions_heading_many')).toBeTruthy()
    expect(screen.getByTestId('song-version-original').textContent).toContain('songpage.original_title')
    const chosen = screen.getByTestId('song-version-v1')
    expect(chosen.getAttribute('aria-current')).toBe('true')
    expect(chosen.getAttribute('href')).toBe('/songs/s1?v=v1')
    const chips = screen.getByRole('group', { name: 'songpage.version_sources_aria' })
    expect(within(chips).getByText('songpage.source_youtube').closest('a')?.getAttribute('href')).toBe('/songs/s1?v=v1&s=youtube')
    expect(screen.getByTestId('song-version-v2').textContent).toContain('songpage.version_no_media')
  })

  it('journey view: a timeline, oldest first; links and the toggle keep the view (S-3)', () => {
    render(
      <SongVersionsPanel
        songId="s1"
        items={[original(['file']), { ...version('late', 'הופעה', ['youtube']), recordedOn: '2026-09-01' }, version('v1', 'דמו', ['file'])]}
        selectedItemId="v1"
        selectedSource="file"
        isOwner={false}
        view="journey"
        originalDate="2026-06-15T10:00:00Z"
        locale="he"
        t={t}
      />,
    )
    const journey = screen.getByTestId('song-journey')
    const order = within(journey).getAllByRole('link').filter((a) => a.dataset.testid).map((a) => a.dataset.testid)
    expect(order).toEqual(['song-version-v1', 'song-version-original', 'song-version-late'])
    expect(screen.getByTestId('song-version-late').getAttribute('href')).toBe('/songs/s1?v=late&view=journey')
    expect(screen.getByText('songpage.view_journey').closest('a')?.getAttribute('aria-current')).toBe('true')
    expect(screen.getByText('songpage.view_list').closest('a')?.getAttribute('href')).toBe('/songs/s1?v=v1')
  })

  it('owner gets "manage versions" and "add a file or link", even with nothing to play', () => {
    render(<SongVersionsPanel songId="s1" items={[original([])]} selectedItemId="original" selectedSource={null} isOwner view="list" originalDate="2026-01-01" locale="he" t={t} />)
    expect(screen.getByText('songpage.manage_versions').closest('a')?.getAttribute('href')).toBe('/songs/s1/versions')
    expect(screen.getByText('songpage.add_source').closest('a')?.getAttribute('href')).toBe('/songs/s1/edit')
  })

  it('renders nothing for others when the song has nothing to play', () => {
    const { container } = render(<SongVersionsPanel songId="s1" items={[original([])]} selectedItemId="original" selectedSource={null} isOwner={false} view="list" originalDate="2026-01-01" locale="he" t={t} />)
    expect(container.innerHTML).toBe('')
  })

  it('S-4: "compare versions" shows only when the page passes a compare link', () => {
    const items = [original(['file']), version('v1', 'אקוסטית', ['file'])]
    const { rerender } = render(<SongVersionsPanel songId="s1" items={items} selectedItemId="original" selectedSource="file" isOwner={false} view="list" originalDate="2026-01-01" locale="en" t={t} compareHref="/songs/s1/compare?a=original&b=v1" />)
    expect(screen.getByTestId('song-compare-entry').getAttribute('href')).toBe('/en/songs/s1/compare?a=original&b=v1')
    rerender(<SongVersionsPanel songId="s1" items={items} selectedItemId="original" selectedSource="file" isOwner={false} view="list" originalDate="2026-01-01" locale="en" t={t} />)
    expect(screen.queryByTestId('song-compare-entry')).toBeNull()
  })
})

describe('SongTabs', () => {
  const tabs = [
    { id: 'lyrics', label: 'Lyrics', content: <p>lyrics body</p> },
    { id: 'production', label: 'Production', content: <p>checklist body</p> },
    { id: 'suggestions', label: 'Suggestions', content: <p>suggestions body</p> },
  ]

  it('shows the first panel; the others stay mounted but hidden', () => {
    render(<SongTabs tabs={tabs} ariaLabel="about" />)
    expect(screen.getByRole('tab', { name: 'Lyrics' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('lyrics body').closest('[role=tabpanel]')?.hasAttribute('hidden')).toBe(false)
    expect(screen.getByText('checklist body').closest('[role=tabpanel]')?.hasAttribute('hidden')).toBe(true)
  })

  it('switches on click', () => {
    render(<SongTabs tabs={tabs} ariaLabel="about" />)
    fireEvent.click(screen.getByRole('tab', { name: 'Suggestions' }))
    expect(screen.getByRole('tab', { name: 'Suggestions' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('suggestions body').closest('[role=tabpanel]')?.hasAttribute('hidden')).toBe(false)
  })

  it('Home / End and arrows move between tabs (wrapping)', () => {
    render(<SongTabs tabs={tabs} ariaLabel="about" />)
    const list = screen.getByRole('tablist')
    fireEvent.keyDown(list, { key: 'End' })
    expect(screen.getByRole('tab', { name: 'Suggestions' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    fireEvent.keyDown(list, { key: 'Home' })
    expect(screen.getByRole('tab', { name: 'Lyrics' }).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Lyrics' }))
  })

  it('a single tab renders its panel without a tab strip', () => {
    render(<SongTabs tabs={[tabs[2]]} ariaLabel="about" />)
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.getByText('suggestions body')).toBeTruthy()
  })
})

describe('KeepListening', () => {
  const song = (id: string, byline: string | null = null) => ({ id, title: `title ${id}`, coverUrl: null, byline })

  it('switches between "more by" and "similar"', () => {
    render(<KeepListening more={[song('a')]} similar={[song('b', 'Dana')]} creatorName="נועה" creatorUsername="noa" />)
    expect(screen.getByText('title a').closest('a')?.getAttribute('href')).toBe('/songs/a')
    expect(screen.queryByText('title b')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'songpage.more_similar' }))
    expect(screen.getByText('title b')).toBeTruthy()
    expect(screen.getByText('Dana')).toBeTruthy()
  })

  it('shows a single list without chips', () => {
    render(<KeepListening more={[]} similar={[song('b')]} creatorName="נועה" creatorUsername="noa" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('title b')).toBeTruthy()
  })

  it('renders nothing when both lists are empty', () => {
    const { container } = render(<KeepListening more={[]} similar={[]} creatorName="נועה" creatorUsername="noa" />)
    expect(container.innerHTML).toBe('')
  })
})

describe('SongSaveShare', () => {
  beforeEach(() => {
    mocks.insert.mockReset().mockResolvedValue({ error: null })
    mocks.deleteEqs.mockReset()
  })

  it('guests get a sign-in link instead of a save button', () => {
    render(<SongSaveShare songId="s1" songTitle="שיר" userId={null} initialSaved={false} />)
    expect(screen.getByText('songpage.save').closest('a')?.getAttribute('href')).toBe('/?auth=login&reason=save&returnTo=%2Fsongs%2Fs1')
  })

  it('saves, then unsaves', async () => {
    render(<SongSaveShare songId="s1" songTitle="שיר" userId="me" initialSaved={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'songpage.save' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'songpage.saved' }).getAttribute('aria-pressed')).toBe('true'))
    expect(mocks.insert).toHaveBeenCalledWith({ song_id: 's1', user_id: 'me' })
    fireEvent.click(screen.getByRole('button', { name: 'songpage.saved' }))
    await waitFor(() => expect(mocks.deleteEqs).toHaveBeenCalledWith([['song_id', 's1'], ['user_id', 'me']]))
    await waitFor(() => expect(screen.getByRole('button', { name: 'songpage.save' })).toBeTruthy())
  })

  it('a failed save shows an alert and keeps the state', async () => {
    mocks.insert.mockResolvedValue({ error: { code: '42501', message: 'denied' } })
    render(<SongSaveShare songId="s1" songTitle="שיר" userId="me" initialSaved={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'songpage.save' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('songpage.save_error (42501)'))
    expect(screen.getByRole('button', { name: 'songpage.save' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('share copies the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    render(<SongSaveShare songId="s1" songTitle="שיר" userId={null} initialSaved={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'songpage.share' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'songpage.link_copied' })).toBeTruthy())
    expect(writeText).toHaveBeenCalledWith(window.location.href.split('#')[0])
  })
})

describe('SongSidePanel', () => {
  const base = {
    creator: { id: 'owner1', username: 'noa', displayName: 'נועה', avatarUrl: null, bio: 'ביו' },
    team: [],
    versionTitle: null,
    versionAbout: null,
    description: null,
    tags: [],
    contractLabel: 'שותפות',
    readinessLabel: 'דמו',
    more: [],
    similar: [],
    locale: 'he' as const,
    t,
  }

  it('signed-in visitors message the creator; the team card is hidden while empty', () => {
    render(<SongSidePanel {...base} isOwner={false} isAuthenticated />)
    const links = screen.getAllByRole('link', { name: /profile.send_message|songpage.collab_cta/ })
    expect(links.every((a) => a.getAttribute('href') === '/inbox?to=owner1')).toBe(true)
    expect(links).toHaveLength(2)
    expect(screen.queryByText('songpage.team_heading')).toBeNull()
  })

  it('guests go through the sign-in modal', () => {
    render(<SongSidePanel {...base} isOwner={false} isAuthenticated={false} />)
    expect(screen.getByText('profile.contact_signin').closest('a')?.getAttribute('href')).toBe('/?auth=login&reason=contact&to=owner1')
  })

  it('the owner sees no message CTA, and a hint for the empty team', () => {
    render(<SongSidePanel {...base} isOwner isAuthenticated />)
    expect(screen.queryByText('profile.send_message')).toBeNull()
    expect(screen.queryByText('songpage.collab_cta')).toBeNull()
    expect(screen.getByText('songpage.team_empty_owner')).toBeTruthy()
  })

  it('team members with a profile link to it, with their roles', () => {
    render(
      <SongSidePanel
        {...base}
        team={[
          { key: 'p:u1', name: 'דנה', username: 'dana', avatarUrl: null, roles: ['שירה', 'עיבוד'] },
          { key: 'n:רון', name: 'רון', username: null, avatarUrl: null, roles: ['מיקס'] },
        ]}
        isOwner={false}
        isAuthenticated
      />,
    )
    expect(screen.getByText('דנה').closest('a')?.getAttribute('href')).toBe('/pro/dana')
    expect(screen.getByText('שירה · עיבוד')).toBeTruthy()
    expect(screen.getByText('רון').closest('a')).toBeNull()
  })

  it('a chosen version names its team and shows its notes (v0.11.93)', () => {
    render(<SongSidePanel {...base} versionTitle="דמו" versionAbout="הוקלט בבית" isOwner isAuthenticated />)
    expect(screen.getByText('songpage.team_heading_version')).toBeTruthy()
    expect(screen.getByText('songpage.team_empty_version_owner')).toBeTruthy()
    expect(screen.getByText('songpage.version_about_heading')).toBeTruthy()
    expect(screen.getByText('הוקלט בבית')).toBeTruthy()
  })
})
