/**
 * src/test/creator-listening.render.test.tsx  (v0.11.108 — §0.11.108-B)
 *
 * Listening mode from a creator's profile plays only that creator's
 * songs. Before, the only entry (the song page's "listening mode" link
 * beside "more by <name>") went to /songs and did not even open the
 * player; there everyone's songs played.
 *   - the profile button opens the player with the profile's songs and
 *     the creator's name; `?listen=1` opens it straight away;
 *   - the panel offers no other source in that mode;
 *   - the song page links "more by" to the creator's listening mode and
 *     "similar" to the /songs one, in the visitor's language.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { ReactNode } from 'react'

const mocks = vi.hoisted(() => ({
  locale: 'he' as 'he' | 'en',
  modeProps: null as null | Record<string, unknown>,
}))

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (k: string) => k, dir: 'rtl', locale: mocks.locale }),
}))
vi.mock('@/c/ui/LLink', () => ({
  LLink: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}))
vi.mock('@/c/sng/ListeningMode', () => ({
  ListeningMode: (props: Record<string, unknown>) => {
    mocks.modeProps = props
    return <div data-testid="player"><button type="button" onClick={props.onClose as () => void}>close</button></div>
  },
}))

import { ProfileListening } from '@/c/pro/ProfileListening'
import { ListeningModePanel } from '@/c/sng/ListeningModePanel'
import { KeepListening } from '@/c/sng/page/KeepListening'

const songs = [{ id: 'a' }, { id: 'b' }] as never

beforeEach(() => {
  mocks.locale = 'he'
  mocks.modeProps = null
  document.body.style.paddingBottom = ''
})

describe('profile: listening to one creator', () => {
  it('the button opens the player with only the profile songs', () => {
    render(<ProfileListening songs={songs} currentUserId={undefined} creatorName="נועה" />)
    expect(screen.queryByTestId('player')).toBeNull()
    const button = screen.getByRole('button', { name: 'profile.listen_btn' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(mocks.modeProps).toMatchObject({ initialSongs: songs, creatorName: 'נועה', currentUserId: undefined })
    expect(screen.getByRole('button', { name: 'songs.listening_mode_active' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.body.style.paddingBottom).toBe('14rem')
    fireEvent.click(screen.getByRole('button', { name: 'close' }))
    expect(screen.queryByTestId('player')).toBeNull()
    expect(document.body.style.paddingBottom).toBe('')
  })

  it('?listen=1 opens it straight away', () => {
    render(<ProfileListening songs={songs} currentUserId="me" creatorName="נועה" initialOpen />)
    expect(screen.getByTestId('player')).toBeTruthy()
  })

  it('no songs → no button', () => {
    const { container } = render(<ProfileListening songs={[] as never} currentUserId="me" creatorName="נועה" initialOpen />)
    expect(container.innerHTML).toBe('')
  })
})

describe('the panel in creator mode', () => {
  const props = {
    source: 'current' as const, onSourceChange: () => {}, genreFilter: '', onGenreFilterChange: () => {},
    readinessFilter: '' as const, onReadinessFilterChange: () => {}, isGuest: true, personalSourceBlocked: false,
    sourceError: null, songCount: 2, currentIndex: 0, currentSong: null, loadingSource: false, emptyMessage: null,
    filtersOpen: false, onFiltersOpenChange: () => {}, volume: 1, onVolumeChange: () => {}, muted: false, onMutedToggle: () => {},
  }

  it('shows the creator as the only source', () => {
    render(<ListeningModePanel {...props} creatorName="נועה" />)
    expect(screen.getByText('listening.creator_source')).toBeTruthy()
    expect(screen.getByText('listening.creator_source_desc')).toBeTruthy()
    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  })

  it('without a creator the four sources stay', () => {
    render(<ListeningModePanel {...props} />)
    expect(screen.queryByText('listening.creator_source')).toBeNull()
    // "current" is a button; the three personal ones are sign-in links for a guest.
    expect(screen.getAllByRole('link')).toHaveLength(3)
  })
})

describe('song page: "keep listening" link', () => {
  const song = (id: string) => ({ id, title: `title ${id}`, coverUrl: null, byline: null })

  it('"more by" → the creator\'s listening mode; "similar" → /songs', () => {
    render(<KeepListening more={[song('a')]} similar={[song('b')]} creatorName="נועה" creatorUsername="noa" />)
    expect(screen.getByRole('link', { name: 'songpage.listen_creator' }).getAttribute('href')).toBe('/pro/noa?listen=1')
    fireEvent.click(screen.getByRole('button', { name: 'songpage.more_similar' }))
    expect(screen.getByRole('link', { name: 'songs.listening_mode' }).getAttribute('href')).toBe('/songs?listen=1')
  })

  it('follows the language', () => {
    mocks.locale = 'en'
    render(<KeepListening more={[song('a')]} similar={[]} creatorName="Noa" creatorUsername="noa" />)
    expect(screen.getByRole('link', { name: 'songpage.listen_creator' }).getAttribute('href')).toBe('/en/pro/noa?listen=1')
  })
})
