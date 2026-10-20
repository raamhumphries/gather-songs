// ============================================================
// src/lib/songCompare.ts (v0.11.99 — song page S-4, design ב׳)
//
// "Compare two versions": ONE player with an A/B switch that carries
// on from the same second in the other version (the operator picked
// option ב׳ on the S-4 design canvas).
//
// The switch only works between two files the site's own <audio> can
// play and seek, so a listen item is comparable only when it has an
// uploaded file that still exists. YouTube / Spotify / Suno can't be
// timed from here — with fewer than two comparable items the compare
// entry is not shown at all, and the compare page sends people back.
//
// No React, no Supabase — unit-tested in src/test/song-compare.test.ts.
// ============================================================

import type { ListenItem } from '@/lib/songPage'

/** The song_files row an item plays: the song's main file for the original. */
export function itemFileId(item: ListenItem, primaryFileId: string | null): string | null {
  return item.id === 'original' ? primaryFileId : item.fileId
}

/** Items with an uploaded file that exists, in listen-column order. */
export function comparableItems(items: ListenItem[], primaryFileId: string | null, fileIds: ReadonlySet<string>): ListenItem[] {
  return items.filter((item) => {
    if (!item.sources.some((s) => s.kind === 'file')) return false
    const id = itemFileId(item, primaryFileId)
    return !!id && fileIds.has(id)
  })
}

/**
 * Sides A and B for `?a=` / `?b=`: A defaults to the first item; B to
 * the first other one. The two are never the same item. Null when
 * there aren't two items to compare.
 */
export function resolveComparePair(
  items: ListenItem[],
  a: string | null | undefined,
  b: string | null | undefined,
): { a: ListenItem; b: ListenItem } | null {
  if (items.length < 2) return null
  const first = items.find((i) => i.id === a) ?? items[0]
  const second = items.find((i) => i.id === b && i.id !== first.id) ?? items.find((i) => i.id !== first.id)!
  return { a: first, b: second }
}

/** `/songs/<id>/compare?a=…&b=…`. */
export function compareHref(songId: string, a: string, b: string): string {
  return `/songs/${songId}/compare?${new URLSearchParams({ a, b }).toString()}`
}

/**
 * Where the other side should start when the listener switches: the
 * same second, kept inside the other file (a shorter take ends early).
 */
export function switchTime(currentTime: number, otherDuration: number): number {
  const t = Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0
  if (!Number.isFinite(otherDuration) || otherDuration <= 0) return t
  return Math.min(t, Math.max(0, otherDuration - 0.25))
}
