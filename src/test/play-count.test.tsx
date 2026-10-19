/**
 * src/test/play-count.test.tsx  (v0.11.91 — status-board U-5)
 *
 * `songs.play_count` never moved (nothing wrote it, and listeners can't
 * UPDATE other users' songs). m020 adds the SECURITY DEFINER
 * `record_song_play`; src/lib/playCount.ts calls it at most once per
 * song per browser session, never throwing (before m020 the call fails).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, fireEvent } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/lib/sb/client', () => ({ createClient: () => ({ rpc: mocks.rpc }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import {
  parsePlayed,
  claimPlay,
  recordSongPlay,
  resetPlayCountMemory,
  PLAYED_STORAGE_KEY,
  type PlayedStorage,
  type PlayRpcClient,
} from '@/lib/playCount'
import { SongPlayer } from '@/c/sng/SongPlayer'

function memoryStorage(): PlayedStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v) } }
}
const throwingStorage: PlayedStorage = {
  getItem: () => { throw new Error('blocked') },
  setItem: () => { throw new Error('blocked') },
}
const client = () => ({ rpc: mocks.rpc }) as unknown as PlayRpcClient

beforeEach(() => {
  resetPlayCountMemory()
  mocks.rpc.mockReset().mockResolvedValue({ error: null })
  window.sessionStorage.clear()
})

describe('parsePlayed', () => {
  it('reads a list of ids and ignores anything malformed', () => {
    expect(parsePlayed('["a","b"]')).toEqual(['a', 'b'])
    expect(parsePlayed('["a",3,null]')).toEqual(['a'])
    expect(parsePlayed('{"a":1}')).toEqual([])
    expect(parsePlayed('not json')).toEqual([])
    expect(parsePlayed(null)).toEqual([])
  })
})

describe('claimPlay', () => {
  it('claims a song once per session', () => {
    const storage = memoryStorage()
    expect(claimPlay(storage, 's1')).toBe(true)
    expect(claimPlay(storage, 's1')).toBe(false)
    expect(claimPlay(storage, 's2')).toBe(true)
    expect(parsePlayed(storage.data.get(PLAYED_STORAGE_KEY))).toEqual(['s1', 's2'])
  })

  it('remembers across a reload of the tab (stored ids)', () => {
    const storage = memoryStorage()
    storage.setItem(PLAYED_STORAGE_KEY, '["s1"]')
    expect(claimPlay(storage, 's1')).toBe(false)
  })

  it('still de-duplicates when storage throws', () => {
    expect(claimPlay(throwingStorage, 's1')).toBe(true)
    expect(claimPlay(throwingStorage, 's1')).toBe(false)
  })
})

describe('recordSongPlay', () => {
  it('calls record_song_play once per song', async () => {
    const storage = memoryStorage()
    await recordSongPlay(client(), storage, 's1')
    await recordSongPlay(client(), storage, 's1')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('record_song_play', { p_song_id: 's1' })
  })

  it('never throws — before m020 the RPC fails', async () => {
    mocks.rpc.mockRejectedValue(new Error('function not found'))
    await expect(recordSongPlay(client(), memoryStorage(), 's1')).resolves.toBeUndefined()
  })

  it('ignores an empty id', async () => {
    await recordSongPlay(client(), memoryStorage(), '')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})

describe('SongPlayer counts a native play', () => {
  it('first play of the song calls the RPC; a second play does not', () => {
    const { container } = render(<SongPlayer audioUrl="https://x/a.mp3" title="שיר" songId="s9" />)
    const audio = container.querySelector('audio')!
    fireEvent.play(audio)
    fireEvent.play(audio)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('record_song_play', { p_song_id: 's9' })
  })

  it('without a songId nothing is counted', () => {
    const { container } = render(<SongPlayer audioUrl="https://x/a.mp3" title="שיר" />)
    fireEvent.play(container.querySelector('audio')!)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})

describe('m020 migration', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m020_song_play_count.sql'), 'utf-8')
    .replace(/--.*$/gm, '')
  const fn = sql.slice(sql.indexOf('FUNCTION public.record_song_play'), sql.indexOf('COMMENT ON FUNCTION'))

  it('record_song_play is SECURITY DEFINER with a pinned search_path (Convention #25)', () => {
    expect(fn).toMatch(/SECURITY DEFINER/)
    expect(fn).toMatch(/SET search_path = public, pg_temp/)
  })

  it('counts only public songs and never the owner', () => {
    expect(fn).toMatch(/is_public = TRUE/)
    expect(fn).toMatch(/owner_id IS DISTINCT FROM auth\.uid\(\)/)
    expect(fn).toMatch(/SET play_count = play_count \+ 1/)
  })

  it('locks play_count against direct writes and keeps plays out of updated_at', () => {
    expect(sql).toMatch(/NEW\.play_count := OLD\.play_count/)
    expect(sql).toMatch(/EXECUTE FUNCTION public\.touch_song_updated_at\(\)/)
  })
})
