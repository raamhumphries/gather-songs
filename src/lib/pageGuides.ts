// ============================================================
// src/lib/pageGuides.ts (v0.11.90 — status-board U-6)
//
// The first-visit "what's on this page" guide. The operator asked:
//   "הייתי רוצה שבכניסה לכל עמוד באתר יהיה פופאפ פשוט וקצר שמספר
//    בקצרה מה יש בעמוד ומה המשתמש אמור לעשות בו."
//
// This file is pure (no React, no DOM globals) and unit-tested in
// src/test/page-guides.test.ts:
//   • guideKeyForPath — which guide (if any) a URL path gets;
//   • the remembered state — which guides were seen, and whether the
//     user turned first-visit guides off — as a tiny JSON value kept in
//     localStorage by <PageGuide> (per browser; no account needed).
//
// Copy lives in translations.csv under `guide.<key>.*`: a title, one
// "what's here" sentence, and up to three "what you can do" points
// (GUIDE_POINTS says how many each page has).
// ============================================================

/** Pages that have a guide, with how many "what you can do" points. */
export const GUIDE_POINTS = {
  home: 3,
  songs: 3,
  song: 3,
  songs_new: 3,
  write: 3,
  map: 3,
  net: 3,
  deals: 2,
  profile: 3,
  profile_edit: 3,
  dash: 3,
  mine: 3,
  favs: 2,
  sugg: 2,
  following: 2,
  inbox: 3,
  search: 2,
  about: 0,
  contact: 2,
} as const

export type GuideKey = keyof typeof GUIDE_POINTS

const STATIC_ROUTES: Record<string, GuideKey> = {
  '/': 'home',
  '/songs': 'songs',
  '/songs/new': 'songs_new',
  '/write': 'write',
  '/map': 'map',
  '/net': 'net',
  '/deals': 'deals',
  '/dash': 'dash',
  '/mine': 'mine',
  '/favs': 'favs',
  '/sugg': 'sugg',
  '/following': 'following',
  '/inbox': 'inbox',
  '/search': 'search',
  '/about': 'about',
  '/contact': 'contact',
}

/**
 * The guide for a URL path, or `null`. Accepts the user-visible path:
 * the `/en` prefix, a trailing slash, a query string and a hash are
 * all ignored. Pages without a guide (terms, auth callback, song edit)
 * return `null`.
 */
export function guideKeyForPath(rawPath: string | null | undefined): GuideKey | null {
  if (!rawPath) return null
  let path = rawPath.split(/[?#]/)[0]
  if (path === '/en' || path.startsWith('/en/')) path = path.slice(3) || '/'
  if (path.length > 1) path = path.replace(/\/+$/, '')
  if (!path.startsWith('/')) path = `/${path}`

  if (STATIC_ROUTES[path]) return STATIC_ROUTES[path]
  if (/^\/songs\/[^/]+$/.test(path)) return 'song'
  if (/^\/pro\/[^/]+\/edit$/.test(path)) return 'profile_edit'
  if (/^\/pro\/[^/]+$/.test(path)) return 'profile'
  return null
}

/** What we remember per browser. */
export interface GuideState {
  /** Guides already shown (each opens by itself only once). */
  seen: GuideKey[]
  /** "Don't show guides when I open pages" — the "?" still works. */
  off: boolean
}

export const GUIDE_STORAGE_KEY = 'gs.pageGuides.v1'

export const EMPTY_GUIDE_STATE: GuideState = { seen: [], off: false }

/** Parse the stored value; anything unexpected → a fresh state. */
export function parseGuideState(raw: string | null | undefined): GuideState {
  if (!raw) return EMPTY_GUIDE_STATE
  try {
    const value = JSON.parse(raw) as Partial<GuideState>
    const seen = Array.isArray(value.seen)
      ? value.seen.filter((k): k is GuideKey => typeof k === 'string' && k in GUIDE_POINTS)
      : []
    return { seen: [...new Set(seen)], off: value.off === true }
  } catch {
    return EMPTY_GUIDE_STATE
  }
}

/** Should this page's guide open by itself? */
export function shouldAutoOpen(state: GuideState, key: GuideKey | null): boolean {
  return key !== null && !state.off && !state.seen.includes(key)
}

export function markSeen(state: GuideState, key: GuideKey): GuideState {
  return state.seen.includes(key) ? state : { ...state, seen: [...state.seen, key] }
}

export function turnOff(state: GuideState): GuideState {
  return { ...state, off: true }
}

/** Minimal Storage surface, so tests and private-mode failures are easy to handle. */
export interface GuideStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** Read the state; storage that throws (private mode, blocked) → fresh state. */
export function loadGuideState(storage: GuideStorage | null | undefined): GuideState {
  try {
    return parseGuideState(storage?.getItem(GUIDE_STORAGE_KEY))
  } catch {
    return EMPTY_GUIDE_STATE
  }
}

/** Write the state; a storage failure is ignored (guide just reappears later). */
export function saveGuideState(storage: GuideStorage | null | undefined, state: GuideState): void {
  try {
    storage?.setItem(GUIDE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* storage unavailable — nothing to do */
  }
}

/** Custom DOM event the "?" button dispatches to open the current guide. */
export const OPEN_GUIDE_EVENT = 'gs:open-page-guide'
