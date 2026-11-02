/**
 * src/test/profile-page.render.test.tsx  (v0.11.89 — status-board U-2 / U-4)
 *
 * Renders the real `/pro/[username]` server page with a fake Supabase
 * client and pins what the operator asked for:
 *   - a way to contact the creator (signed-in → /inbox?to=<id>; guest →
 *     sign-in with reason=contact; owner → edit instead);
 *   - an "About" card that keeps paragraphs, shows links and tags;
 *   - links only as safe http(s) hrefs (a `javascript:` value never renders);
 *   - banner when `cover_url` is set; page still works before m019
 *     (cover query errors → no banner, no crash);
 *   - completeness meter on your own profile only.
 * Child components with their own tests (songs grid, reviews) are stubbed.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'

type Row = Record<string, unknown>

const db = vi.hoisted(() => ({
  user: null as { id: string } | null,
  profile: null as Row | null,
  cover: { data: null as Row | null, error: null as unknown },
  listening: null as Record<string, unknown> | null,
  tables: {} as Record<string, unknown[]>,
  // v0.11.116 — m024's columns: missing (error) unless a test sets rows.
  extras: null as null | { id: string; tagline: string | null; open_to_collab: boolean }[],
  // v0.11.124 — m028's columns: missing (error) unless a test sets a row.
  role: null as null | { primary_role: string | null; role_details: unknown; services?: unknown },
  // v0.11.125 — m029: the default contract type (undefined = column missing)
  // and its history (public via the RPC; own rows via the table).
  contract: undefined as undefined | string | null,
  history: [] as Row[],
}))

vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from(table: string) {
      let columns = ''
      const builder: Record<string, unknown> = {}
      for (const m of ['eq', 'order', 'limit', 'in']) builder[m] = () => builder
      builder.select = (cols: string) => { columns = cols; return builder }
      builder.single = async () => ({ data: db.profile, error: null })
      builder.maybeSingle = async () => {
        if (table === 'profiles' && columns === 'cover_url') return db.cover
        if (table === 'profiles' && columns.includes('role_details')) {
          return db.role ? { data: db.role, error: null } : { data: null, error: { code: '42703' } }
        }
        if (table === 'profiles' && columns === 'default_contract_type') {
          return db.contract === undefined
            ? { data: null, error: { code: '42703' } }
            : { data: { default_contract_type: db.contract }, error: null }
        }
        return { data: null, error: null }
      }
      builder.then = (resolve: (v: unknown) => void) => {
        if (table === 'profiles' && columns.includes('tagline')) {
          return resolve(db.extras ? { data: db.extras, error: null } : { data: null, error: { code: '42703' } })
        }
        if (table === 'rights_log') {
          return resolve(db.contract === undefined ? { data: null, error: { code: '42P01' } } : { data: db.history, error: null })
        }
        return resolve({ data: db.tables[table] ?? [], error: null })
      }
      return builder
    },
    async rpc(fn: string) {
      if (fn === 'contract_default_history' && db.contract !== undefined) {
        // The public read never carries notes.
        return { data: db.history.map(({ note: _note, ...rest }) => rest), error: null }
      }
      return { data: null, error: { code: 'PGRST202' } }
    },
  }),
}))
vi.mock('@/i18n/serverT', () => ({
  getServerT: async () => ({ t: (key: string) => key, locale: 'he' }),
}))
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('notFound') } }))
// v0.11.126 — the quote form is a client component.
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (key: string) => key, locale: 'he' }) }))
vi.mock('@/c/sng/SongGrid', () => ({ SongGrid: () => <div data-testid="songs" /> }))
vi.mock('@/c/pro/CreatorReviewControl', () => ({ CreatorReviewControl: () => <div data-testid="review-control" /> }))
vi.mock('@/c/pro/CreatorReviewsList', () => ({ CreatorReviewsList: () => <div data-testid="reviews" /> }))
vi.mock('@/c/seo/JsonLd', () => ({ JsonLd: () => null }))
vi.mock('@/c/pro/ProfileListening', () => ({
  ProfileListening: (props: Record<string, unknown>) => { db.listening = props; return null },
}))

import ProfilePage from '@/app/pro/[username]/page'

const BASE: Row = {
  id: 'p1', username: 'noa', display_name: 'נועה', avatar_url: null,
  bio: 'שורה ראשונה\n\nפסקה שנייה', city: 'חיפה',
  website_url: 'noa.co.il', youtube_url: 'javascript:alert(1)', spotify_url: null,
  instagram_url: 'https://instagram.com/noa', soundcloud_url: null,
  average_review: '4.50', review_count: 2,
  profile_expertise_tags: [{ tag: 'מפיק' }], profile_looking_for_tags: [],
}

async function renderProfile(searchParams: Record<string, string> = {}) {
  return render(await ProfilePage({ params: Promise.resolve({ username: 'noa' }), searchParams: Promise.resolve(searchParams) }))
}

describe('/pro/[username] — rich profile (v0.11.89)', () => {
  beforeEach(() => {
    db.user = null
    db.profile = { ...BASE }
    db.cover = { data: { cover_url: null }, error: null }
    db.tables = {}
    db.extras = null
    db.role = null
    db.contract = undefined
    db.history = []
  })

  it('signed-in visitor gets a "send message" link to the inbox', async () => {
    db.user = { id: 'someone-else' }
    await renderProfile()
    expect(screen.getByRole('link', { name: 'profile.send_message' }).getAttribute('href')).toBe('/inbox?to=p1')
    expect(screen.queryByRole('link', { name: 'profile.edit_short' })).toBeNull()
  })

  it('guest gets a sign-in link with reason=contact', async () => {
    await renderProfile()
    expect(screen.getByRole('link', { name: 'profile.contact_signin' }).getAttribute('href'))
      .toBe('/?auth=login&reason=contact&to=p1')
  })

  it('owner gets "edit" instead of a contact button', async () => {
    db.user = { id: 'p1' }
    await renderProfile()
    expect(screen.getByRole('link', { name: 'profile.edit_short' }).getAttribute('href')).toBe('/pro/noa/edit')
    expect(screen.queryByRole('link', { name: 'profile.send_message' })).toBeNull()
  })

  it('shows the About card with paragraphs kept, safe links and tags', async () => {
    const { container } = await renderProfile()
    const about = screen.getByRole('region', { name: 'profile.section_about' })
    const text = about.querySelector('p.whitespace-pre-line')
    expect(text?.textContent).toBe('שורה ראשונה\n\nפסקה שנייה')
    const hrefs = within(about).getAllByRole('link').map(a => a.getAttribute('href'))
    expect(hrefs).toEqual(['https://noa.co.il/', 'https://instagram.com/noa'])
    expect(container.innerHTML).not.toContain('javascript:')
    expect(within(about).getByText('מפיק')).toBeTruthy()
  })

  it('external links open safely in a new tab', async () => {
    await renderProfile()
    const link = screen.getByRole('link', { name: 'profile.link_instagram' })
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(link.getAttribute('rel')).toContain('nofollow')
  })

  it('hides the About card from visitors when there is nothing in it', async () => {
    db.profile = { ...BASE, bio: null, website_url: null, youtube_url: null, instagram_url: null, profile_expertise_tags: [] }
    await renderProfile()
    expect(screen.queryByRole('region', { name: 'profile.section_about' })).toBeNull()
  })

  it('prompts the owner to write an About text when empty', async () => {
    db.user = { id: 'p1' }
    db.profile = { ...BASE, bio: '' }
    await renderProfile()
    const about = screen.getByRole('region', { name: 'profile.section_about' })
    expect(within(about).getByText('profile.about_empty_own')).toBeTruthy()
    expect(within(about).getByRole('link', { name: 'profile.about_add' }).getAttribute('href')).toBe('/pro/noa/edit')
  })

  it('shows the banner when cover_url is set', async () => {
    db.cover = { data: { cover_url: 'https://cdn.example.co/u/cover.jpg' }, error: null }
    const { container } = await renderProfile()
    expect(container.querySelector('img[src*="cover.jpg"]')).not.toBeNull()
  })

  it('still renders (no banner) before m019 adds the column', async () => {
    db.cover = { data: null, error: { code: '42703', message: 'column does not exist' } }
    const { container } = await renderProfile()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('נועה')
    expect(container.querySelector('img[src*="cover"]')).toBeNull()
  })

  it('shows the completeness meter only on your own profile', async () => {
    await renderProfile()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('owner sees what is missing, banner included once supported', async () => {
    db.user = { id: 'p1' }
    await renderProfile()
    const bar = screen.getByRole('progressbar')
    // has: expertise, city, links — missing: avatar, cover, and bio (the
    // test bio is shorter than BIO_MIN_LENGTH, so it counts as unwritten)
    // → 3 of 6
    expect(bar.getAttribute('aria-valuenow')).toBe('50')
    expect(screen.getByRole('link', { name: '+ profile.completeness_item_bio' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '+ profile.completeness_item_avatar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '+ profile.completeness_item_cover' })).toBeTruthy()
  })

  it('shows the rating and song-count chips', async () => {
    await renderProfile()
    expect(screen.getByRole('link', { name: /4\.5/ }).getAttribute('href')).toBe('#reviews')
    expect(screen.getByRole('link', { name: /profile.stat_songs_many/ }).getAttribute('href')).toBe('#songs')
  })

  // v0.11.108 (§0.11.108-B) — listening mode with this creator's songs only.
  it('hands the creator\'s songs to listening mode; ?listen=1 opens it', async () => {
    await renderProfile()
    expect(db.listening).toMatchObject({ songs: [], creatorName: 'נועה', currentUserId: undefined, initialOpen: false })
    await renderProfile({ listen: '1' })
    expect(db.listening).toMatchObject({ initialOpen: true })
  })

  // v0.11.112 — "songs I worked on": other people's public songs.
  it('lists the songs this person is credited on, with roles and owner', async () => {
    const otherSong = { id: 's9', title: 'שיר של דנה', cover_url: null, is_public: true, owner_id: 'dana', created_at: '2026-10-01T00:00:00Z', profiles: { username: 'dana', display_name: 'דנה' } }
    db.tables = {
      song_production_checklist: [{ role: 'מיקסר/ת', song: otherSong }],
      song_version_credits: [{ role: 'גיטריסט/ית', song: otherSong }],
    }
    await renderProfile()
    const section = screen.getByRole('region', { name: /profile\.credits_heading/ })
    expect(within(section).getByRole('link', { name: 'שיר של דנה' }).getAttribute('href')).toBe('/songs/s9')
    expect(within(section).getByRole('link', { name: 'דנה' }).getAttribute('href')).toBe('/pro/dana')
    expect(within(section).getAllByRole('listitem').map((li) => li.textContent).slice(1)).toEqual(['מיקסר/ת', 'גיטריסט/ית'])
    expect(screen.getByRole('link', { name: /profile\.stat_credits_one/ }).getAttribute('href')).toBe('#credits')
  })

  it('no credits → no section', async () => {
    await renderProfile()
    expect(screen.queryByRole('region', { name: /profile\.credits_heading/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /profile\.stat_credits/ })).toBeNull()
  })

  // v0.11.116 (m024) — the short "about me" line and the open badge.
  it('after m024: the line under the name and the open badge', async () => {
    db.extras = [{ id: 'p1', tagline: 'זמרת ויוצרת מחיפה', open_to_collab: true }]
    await renderProfile()
    expect(screen.getByText('זמרת ויוצרת מחיפה')).toBeTruthy()
    expect(screen.getByText('profile.open_to_collab')).toBeTruthy()
  })

  it('before m024: neither shows, and the meter does not count the line', async () => {
    db.user = { id: 'p1' }
    await renderProfile()
    expect(screen.queryByText('profile.open_to_collab')).toBeNull()
    expect(screen.queryByRole('link', { name: '+ profile.completeness_item_tagline' })).toBeNull()
  })

  it('after m024 with no line: the owner is asked for it', async () => {
    db.user = { id: 'p1' }
    db.extras = [{ id: 'p1', tagline: null, open_to_collab: false }]
    await renderProfile()
    expect(screen.getByRole('link', { name: '+ profile.completeness_item_tagline' })).toBeTruthy()
  })

  // v0.11.123 — role-based profiles (stage 1): the family orders the page.
  describe('by role', () => {
    const otherSong = { id: 's9', title: 'שיר של דנה', cover_url: null, is_public: true, owner_id: 'dana', created_at: '2026-10-01T00:00:00Z', profiles: { username: 'dana', display_name: 'דנה' } }
    const order = (container: HTMLElement) => {
      const ids = ['songs', 'credits']
      const nodes = [...ids.map((id) => container.querySelector(`#${id}`)), screen.getByTestId('reviews')]
      return nodes
        .map((n, i) => ({ n, name: [...ids, 'reviews'][i] }))
        .filter((x) => x.n)
        .sort((a, b) => (a.n!.compareDocumentPosition(b.n!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map((x) => x.name)
    }

    it('a singer: songs, credits, reviews; the roles under the name; "book me to sing"', async () => {
      db.user = { id: 'someone-else' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'כותב/ת מילים' }, { tag: 'זמר/זמרת' }] }
      db.tables = { song_production_checklist: [{ role: 'זמר/זמרת', song: otherSong }] }
      const { container } = await renderProfile()
      expect(order(container)).toEqual(['songs', 'credits', 'reviews'])
      expect(screen.getByText('זמר/זמרת · כותב/ת מילים')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'role.cta.singer' }).getAttribute('href')).toBe('/inbox?to=p1')
      expect(screen.getByRole('region', { name: /profile\.credits_heading/ })).toBeTruthy()
    })

    it('a producer: the work first, then reviews, own songs last; "request a quote"', async () => {
      db.user = { id: 'someone-else' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מפיק/ה מוזיקלי/ת' }] }
      db.tables = { songs: [{ id: 'own' }], song_production_checklist: [{ role: 'מפיק/ה מוזיקלי/ת', song: otherSong }] }
      const { container } = await renderProfile()
      expect(order(container)).toEqual(['credits', 'reviews', 'songs'])
      expect(screen.getByRole('region', { name: /profile\.works_heading/ })).toBeTruthy()
      expect(screen.getByRole('link', { name: 'role.cta.producer' }).getAttribute('href')).toBe('/inbox?to=p1')
      // The credits chip comes before the rating.
      const chips = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
      expect(chips.indexOf('#credits')).toBeLessThan(chips.indexOf('#reviews'))
    })

    it('a service provider with no songs of their own: no songs section or chip for visitors', async () => {
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מעצב/ת קאבר' }] }
      const { container } = await renderProfile()
      expect(container.querySelector('#songs')).toBeNull()
      expect(screen.queryByRole('link', { name: /profile.stat_songs/ })).toBeNull()
      // Guests get the role's wording, with "sign in" said.
      expect(screen.getByRole('link', { name: 'role.cta_signin' }).getAttribute('href')).toBe('/?auth=login&reason=contact&to=p1')
    })

    it('the owner (a service provider) sees the songs section and how the work list fills up', async () => {
      db.user = { id: 'p1' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מיקסר/ת' }] }
      const { container } = await renderProfile()
      expect(container.querySelector('#songs')).toBeTruthy()
      const work = screen.getByRole('region', { name: /profile\.works_heading/ })
      expect(within(work).getByText('profile.works_empty_own')).toBeTruthy()
    })
  })

  // v0.11.124 (m028) — the main role + the facts strip.
  describe('main role + professional details', () => {
    beforeEach(() => {
      db.user = null
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'זמר/זמרת' }, { tag: 'מפיק/ה מוזיקלי/ת' }, { tag: 'מיקסר/ת' }] }
      db.cover = { data: { cover_url: null }, error: null }
      db.tables = {}
      db.extras = null
      db.role = null
    })

    it('before m028: the stage-1 guess (more service roles → a service page), no facts', async () => {
      await renderProfile()
      expect(screen.getByText('מפיק/ה מוזיקלי/ת · מיקסר/ת · זמר/זמרת')).toBeTruthy()
      expect(screen.queryByRole('list', { name: 'details.facts_aria' })).toBeNull()
    })

    it('after m028: the main role decides, and the details show as facts', async () => {
      db.role = { primary_role: 'זמר/זמרת', role_details: { voice: 'alto', remote: true, turnaround: 'week', junk: 'x' } }
      await renderProfile()
      expect(screen.getByText('זמר/זמרת · מפיק/ה מוזיקלי/ת · מיקסר/ת')).toBeTruthy()
      const facts = screen.getByRole('list', { name: 'details.facts_aria' })
      expect([...facts.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
        // (t is the identity here, so a choice shows as its option key.)
        'details.opt.voice.alto', 'details.fact.remote', 'details.opt.turnaround.week',
      ])
      expect(screen.getByRole('link', { name: 'role.cta_signin' })).toBeTruthy()
    })
  })

  describe('partnership direction — the default contract type (m029, v0.11.125)', () => {
    const HISTORY: Row[] = [
      { id: 12, kind: 'default_set', created_at: '2026-11-02T10:00:00.000000+00:00', from_type: 'A', to_type: 'B', reason: 'direction', note: 'private words', row_hash: 'b'.repeat(64) },
      { id: 7, kind: 'default_set', created_at: '2026-10-01T10:00:00+00:00', from_type: null, to_type: 'A', reason: null, note: null, row_hash: 'a'.repeat(64) },
    ]

    it('before m029: no card', async () => {
      await renderProfile()
      expect(screen.queryByRole('heading', { name: 'rights.profile_heading' })).toBeNull()
    })

    it('a visitor sees the default and every change with its reason — never the note', async () => {
      db.contract = 'B'
      db.history = HISTORY
      await renderProfile()
      const card = screen.getByRole('heading', { name: 'rights.profile_heading' }).closest('section') as HTMLElement
      expect(within(card).getByText('שותפות לפי אחוזים')).toBeTruthy()
      expect(within(card).getByText('rights.profile_history')).toBeTruthy()
      const items = [...card.querySelectorAll('li')].map((li) => li.textContent ?? '')
      expect(items).toHaveLength(2)
      expect(items[0]).toContain('rights.ev.changed')
      expect(items[0]).toContain('rights.reason.direction')
      expect(items[1]).toContain('rights.ev.default_first')
      expect(card.textContent).not.toContain('private words')
      expect(within(card).getByRole('link', { name: 'songpage.collab_what_contract' }).getAttribute('href')).toBe('/deals#intent')
    })

    it('the owner sees their own notes, and is asked to choose when there is no default', async () => {
      db.user = { id: 'p1' }
      db.contract = null
      db.history = [{ ...HISTORY[0], from_type: 'B', to_type: null }]
      await renderProfile()
      const card = screen.getByRole('heading', { name: 'rights.profile_heading' }).closest('section') as HTMLElement
      expect(within(card).getByRole('link', { name: 'rights.profile_choose' }).getAttribute('href')).toBe('/pro/noa/edit#contract-default')
      expect(card.textContent).toContain('rights.ev.default_cleared')
      expect(card.textContent).toContain('private words')
    })

    it('a visitor sees no card when there is no default and no history', async () => {
      db.contract = null
      await renderProfile()
      expect(screen.queryByRole('heading', { name: 'rights.profile_heading' })).toBeNull()
    })
  })

  describe('the service page (P-3, v0.11.126)', () => {
    const MIX = { primary_role: 'מיקסר/ת', role_details: {}, services: [{ code: 'mixing', turnaround: 'week' }, { code: 'hacking' }] }

    it('a mixer with services: "what I do" first, the button goes to the quote form', async () => {
      db.user = { id: 'someone-else' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מיקסר/ת' }] }
      db.role = MIX
      const { container } = await renderProfile()
      const ids = ['services', 'credits', 'reviews', 'songs'].filter((id) => container.querySelector(`#${id}`))
      const pos = (id: string) => [...container.querySelectorAll('[id]')].findIndex((n) => n.id === id)
      expect(ids.map(pos)).toEqual([...ids.map(pos)].sort((a, b) => a - b))
      const services = screen.getByRole('region', { name: 'services.heading' })
      expect(within(services).getAllByRole('listitem').map((li) => li.textContent?.split('services.desc')[0])).toEqual(['services.kind.mixing'])
      expect(screen.getByRole('link', { name: 'role.cta.mix' }).getAttribute('href')).toBe('#quote')
      expect(container.querySelector('#quote')).toBeTruthy()
    })

    it('your own profile: the cards, no quote form, the button edits', async () => {
      db.user = { id: 'p1' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מיקסר/ת' }] }
      db.role = MIX
      const { container } = await renderProfile()
      expect(container.querySelector('#services')).toBeTruthy()
      expect(container.querySelector('#quote')).toBeNull()
    })

    it('two families: a bar of links to each part, in the page\'s order', async () => {
      db.user = { id: 'someone-else' }
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'זמר/זמרת' }, { tag: "ווקאל קואצ'" }] }
      db.role = { primary_role: 'זמר/זמרת', role_details: {}, services: [{ code: 'vocal_lessons' }] }
      db.tables = { songs: [{ id: 'own' }] }
      await renderProfile()
      const nav = screen.getByRole('navigation', { name: 'profile.nav.aria' })
      expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#songs', '#services', '#reviews'])
    })

    it('one family: no bar', async () => {
      db.profile = { ...BASE, profile_expertise_tags: [{ tag: 'מיקסר/ת' }] }
      db.role = MIX
      await renderProfile()
      expect(screen.queryByRole('navigation', { name: 'profile.nav.aria' })).toBeNull()
    })
  })
})
