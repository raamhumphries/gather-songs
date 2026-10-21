/**
 * src/test/profile-credits.test.ts  (v0.11.112)
 *
 * "Songs I worked on": rows naming a person in the production checklist
 * or a version's credits, merged per song.
 */
import { describe, it, expect } from 'vitest'
import { profileCredits, CREDITS_LIMIT, type CreditSourceRow, type CreditSongRow } from '@/lib/profileCredits'

const song = (id: string, extra: Partial<CreditSongRow> = {}): CreditSongRow => ({
  id, title: `שיר ${id}`, cover_url: null, is_public: true, owner_id: 'other',
  created_at: `2026-10-${String(10 + Number(id.replace(/\D/g, '') || 0)).padStart(2, '0')}T00:00:00Z`,
  profiles: { username: 'dana', display_name: 'דנה' }, ...extra,
})
const row = (s: CreditSongRow | null, role: string | null = null): CreditSourceRow => ({ song: s, role })

describe('profileCredits', () => {
  it('one entry per song, roles merged from both sources, newest first', () => {
    const s1 = song('1'), s2 = song('2')
    const out = profileCredits('me', [row(s1, 'מיקסר/ת'), row(s2, 'גיטריסט/ית'), row(s1, 'מיקסר/ת')], [row(s1, 'מאסטרינג')])
    expect(out.map((c) => c.songId)).toEqual(['2', '1'])
    expect(out[1].roles).toEqual(['מיקסר/ת', 'מאסטרינג'])
    expect(out[1]).toMatchObject({ ownerName: 'דנה', ownerUsername: 'dana', title: 'שיר 1' })
  })

  it('leaves out my own songs, private songs and rows without a song', () => {
    const out = profileCredits('me', [row(song('1', { owner_id: 'me' })), row(song('2', { is_public: false })), row(null)])
    expect(out).toEqual([])
  })

  it('no role → listed without roles; owner name falls back to the username', () => {
    const out = profileCredits('me', [row(song('3', { profiles: { username: 'ron', display_name: '  ' } }), '  ')])
    expect(out[0].roles).toEqual([])
    expect(out[0].ownerName).toBe('ron')
  })

  it(`keeps at most ${CREDITS_LIMIT}`, () => {
    const rows = Array.from({ length: CREDITS_LIMIT + 5 }, (_, i) => row(song(`x${i}`, { created_at: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })))
    expect(profileCredits('me', rows)).toHaveLength(CREDITS_LIMIT)
  })
})
