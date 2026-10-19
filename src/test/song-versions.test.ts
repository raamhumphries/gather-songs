/**
 * src/test/song-versions.test.ts  (v0.11.93 — song page S-2, m021)
 *
 * The owner's version drafts: validation mirrors the m021 CHECKs, the
 * rows written for a version and its credits, and the migration itself
 * (RLS on, owner-only writes, a version's file must be of the same song).
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  emptyVersionDraft,
  draftFromVersion,
  validateVersionDraft,
  versionRow,
  creditUsernames,
  creditRows,
  cleanUsername,
  VERSION_KINDS,
  type VersionDraft,
} from '@/lib/songVersions'

const draft = (patch: Partial<VersionDraft> = {}): VersionDraft => ({ ...emptyVersionDraft(), title: 'דמו מהבית', ...patch })

describe('validateVersionDraft', () => {
  it('accepts a minimal draft', () => {
    expect(validateVersionDraft(draft(), null)).toBeNull()
  })

  it.each([
    [{ title: '   ' }, 'title_required'],
    [{ title: 'x'.repeat(81) }, 'title_too_long'],
    [{ about: 'x'.repeat(1001) }, 'about_too_long'],
    [{ recordedOn: '1/2/2026' }, 'date_invalid'],
    [{ youtube: 'javascript:alert(1)' }, 'link_invalid'],
    [{ sunoEmbed: '<iframe src="data:text/html,x"></iframe>' }, 'link_invalid'],
    [{ credits: [{ name: ' ', role: 'שירה', username: '' }] }, 'credit_empty'],
    [{ credits: [{ name: '', role: '', username: '@a b' }] }, 'credit_username_invalid'],
    [{ credits: [{ name: 'x'.repeat(81), role: '', username: '' }] }, 'credit_too_long'],
    [{ credits: Array.from({ length: 21 }, () => ({ name: 'a', role: '', username: '' })) }, 'too_many_credits'],
  ] as [Partial<VersionDraft>, string][])('%j → %s', (patch, expected) => {
    expect(validateVersionDraft(draft(patch), null)).toBe(expected)
  })

  it('checks an upload: present, audio, within the size limit', () => {
    const up = draft({ file: { mode: 'upload' } })
    expect(validateVersionDraft(up, null)).toBe('upload_missing')
    expect(validateVersionDraft(up, { size: 10, type: 'image/png' })).toBe('upload_not_audio')
    expect(validateVersionDraft(up, { size: 25 * 1024 * 1024, type: 'audio/mpeg' })).toBe('upload_too_big')
    expect(validateVersionDraft(up, { size: 10, type: 'audio/mpeg' })).toBeNull()
  })

  it('accepts bare hosts and an iframe snippet for Suno', () => {
    expect(validateVersionDraft(draft({ youtube: 'youtu.be/dQw4w9WgXcQ', sunoEmbed: '<iframe src="https://suno.com/embed/0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d"></iframe>' }), null)).toBeNull()
  })

  it('v0.11.95 — refuses links that will not play', () => {
    expect(validateVersionDraft(draft({ spotify: 'https://spotify.link/abc' }), null)).toBe('link_invalid')
    expect(validateVersionDraft(draft({ suno: 'https://suno.com/s/abc' }), null)).toBe('link_invalid')
    expect(validateVersionDraft(draft({ youtube: 'https://www.youtube.com/playlist?list=PL1' }), null)).toBe('link_invalid')
  })
})

describe('versionRow', () => {
  it('trims, nulls empties, normalises links and the Suno embed', () => {
    expect(versionRow(draft({
      title: '  אקוסטית ', kind: 'acoustic', recordedOn: '2026-05-01', about: '  ',
      youtube: 'youtu.be/dQw4w9WgXcQ', sunoEmbed: '<iframe src="https://suno.com/embed/0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d"></iframe>',
    }), 'f1')).toEqual({
      title: 'אקוסטית', kind: 'acoustic', recorded_on: '2026-05-01', about: null, file_id: 'f1',
      youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', spotify_url: null, suno_url: null,
      suno_embed_url: 'https://suno.com/embed/0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d',
    })
  })
})

describe('credits', () => {
  const d = draft({
    credits: [
      { name: 'דנה', role: 'שירה', username: '' },
      { name: '', role: 'מיקס', username: '@Ron' },
      { name: 'רון', role: 'גיטרות', username: 'ron' },
    ],
  })

  it('cleanUsername drops @ and spaces', () => {
    expect(cleanUsername('  @@noa ')).toBe('noa')
  })

  it('creditUsernames lists each username once', () => {
    expect(creditUsernames(d)).toEqual(['Ron', 'ron'])
  })

  it('creditRows links known usernames (any case) and keeps order', () => {
    const { rows, unknown } = creditRows(d, 'v1', 's1', new Map([['ron', 'u9']]))
    expect(unknown).toEqual([])
    expect(rows).toEqual([
      { version_id: 'v1', song_id: 's1', profile_id: null, name: 'דנה', role: 'שירה', position: 0 },
      { version_id: 'v1', song_id: 's1', profile_id: 'u9', name: null, role: 'מיקס', position: 1 },
      { version_id: 'v1', song_id: 's1', profile_id: 'u9', name: 'רון', role: 'גיטרות', position: 2 },
    ])
  })

  it('reports usernames that do not exist', () => {
    expect(creditRows(d, 'v1', 's1', new Map()).unknown).toEqual(['Ron', 'ron'])
  })
})

describe('draftFromVersion', () => {
  it('round-trips a stored version and its credits', () => {
    expect(draftFromVersion(
      { title: 'רמיקס', kind: 'remix', recorded_on: null, about: 'על', file_id: 'f1', youtube_url: null, spotify_url: 'https://s', suno_url: null, suno_embed_url: null },
      [{ name: null, role: 'רמיקס', profile: { username: 'dj' } }],
    )).toEqual({
      title: 'רמיקס', kind: 'remix', recordedOn: '', about: 'על', file: { mode: 'existing', fileId: 'f1' },
      youtube: '', spotify: 'https://s', suno: '', sunoEmbed: '', credits: [{ name: '', role: 'רמיקס', username: 'dj' }],
    })
  })
})

describe('m021 migration', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m021_song_versions.sql'), 'utf-8').replace(/--.*$/gm, '')

  it('creates the enum with exactly the kinds the app offers', () => {
    const m = sql.match(/CREATE TYPE song_version_kind AS ENUM \(([^)]*)\)/)
    expect(m?.[1].match(/'([a-z]+)'/g)?.map((x) => x.replace(/'/g, ''))).toEqual(VERSION_KINDS)
  })

  it('turns RLS on for both tables', () => {
    expect(sql).toMatch(/ALTER TABLE public\.song_versions\s+ENABLE ROW LEVEL SECURITY/)
    expect(sql).toMatch(/ALTER TABLE public\.song_version_credits ENABLE ROW LEVEL SECURITY/)
  })

  it('every write policy requires the song owner', () => {
    const writes = sql.match(/CREATE POLICY "[a-z_]+_(insert|update|delete)_own"[\s\S]*?;/g) ?? []
    expect(writes).toHaveLength(6)
    for (const policy of writes) expect(policy).toMatch(/s\.owner_id = auth\.uid\(\)/)
  })

  it("a version's file must belong to the same song (insert and update)", () => {
    expect(sql.match(/f\.song_id = song_versions\.song_id/g)).toHaveLength(2)
  })

  it('reads follow the song: public, or the owner', () => {
    expect(sql.match(/s\.is_public = TRUE OR s\.owner_id = auth\.uid\(\)/g)).toHaveLength(2)
  })

  it('is one transaction', () => {
    expect(sql).toMatch(/BEGIN;[\s\S]*COMMIT;/)
  })
})
