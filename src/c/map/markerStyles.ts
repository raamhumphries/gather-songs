// ============================================================
// markerStyles (v0.11.79)
//
// Pure presentational helpers for the CreatorMap markers,
// clusters, and popup HTML. Extracted out of CreatorMap.tsx
// during the v0.11.79 file-splitting refactor.
//
// What lives here:
//   • Constants per marker category: gradient, glow, label,
//     icon SVG, clip-path, border-radius.
//   • categoryOf(tags): match an expertise tag list to one of
//     five marker categories.
//   • escapeHtml(s) / safeUrlForCss(raw): the security helpers
//     used by buildPopupHtml. Extended escape set v0.11.74
//     (single quote covered), CSS-URL allow-list v0.11.74.
//   • buildMarkerHtml / buildSelfMarkerHtml / buildClusterHtml:
//     the three divIcon HTML templates used by Leaflet.
//   • buildPopupHtml: the popup template (HTML string — Leaflet
//     popups don't render React; the locale-aware hrefs and
//     i18n labels are threaded in by the caller).
//
// This file is pure — no React, no Leaflet imports, no DOM, no
// async. It is safe to import from anywhere, including unit
// tests. The unit tests for the security helpers live in
// `src/test/marker-styles.test.ts`.
//
// Why this exists as its own file:
//   Before v0.11.79 every constant + helper above lived inline
//   at the top of CreatorMap.tsx (≈250 lines). That made the
//   main component hard to skim and impossible to test the
//   security helpers in isolation (escapeHtml + safeUrlForCss
//   are the perimeter against XSS via creator-supplied
//   avatar URLs and bio text — they deserve test pins).
// ============================================================

import type { MapCreator } from '@/t/database'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'

export type MarkerCategory = 'singer' | 'producer' | 'musician' | 'writer' | 'other'

export const CATEGORY_KEYWORDS: Record<Exclude<MarkerCategory, 'other'>, string[]> = {
  singer: ['זמר', 'זמרת', 'ווקליסט', 'קולות', 'בק-וקאל', 'וקאל'],
  producer: ['מפיק', 'הפקה', 'הנדסת סאונד', 'עורך', 'מיקס', 'מאסטרינג'],
  musician: ['נגן', 'מוזיקאי', 'גיטריסט', 'תופ', 'בס', 'קליד', 'פסנתר', 'כנר', 'תווים'],
  writer: ['כותב', 'מילים', 'מלחין', 'מחבר', 'יוצר'],
}

// Distinct gradient PER category. Color is one half of the symbology; shape
// is the other half (defined in CATEGORY_CLIP below).
export const CATEGORY_GRADIENT: Record<MarkerCategory, string> = {
  singer:   'linear-gradient(135deg, #00E5FF, #0BA5FF)',
  producer: 'linear-gradient(135deg, #A855F7, #7E22CE)',
  musician: 'linear-gradient(135deg, #AAFF00, #84CC16)',
  writer:   'linear-gradient(135deg, #FFB800, #F59E0B)',
  other:    'linear-gradient(135deg, #00E5FF, #A855F7)',
}

// Glow color (slightly desaturated version of the gradient peak) — used in
// box-shadow so the marker looks like it's emitting light.
export const CATEGORY_GLOW: Record<MarkerCategory, string> = {
  singer:   'rgba(0,229,255,0.55)',
  producer: 'rgba(168,85,247,0.55)',
  musician: 'rgba(170,255,0,0.55)',
  writer:   'rgba(255,184,0,0.55)',
  other:    'rgba(255,255,255,0.40)',
}

// v0.11.58 — label maps to dictionary keys so they flip per locale.
// CATEGORY_KEYWORDS above stay Hebrew (they match against stored
// Hebrew text in DB).
export const CATEGORY_LABEL_KEY: Record<MarkerCategory, string> = {
  singer:   'map.cat_singer',
  producer: 'map.cat_producer',
  musician: 'map.cat_musician',
  writer:   'map.cat_writer',
  other:    'map.cat_other',
}

// A small inline-SVG icon per category, sized to sit inside the shape.
export const CATEGORY_ICON: Record<MarkerCategory, string> = {
  singer: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
  producer: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  musician: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  writer: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>`,
  other: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
}

// SHAPE per category. Each value is a CSS `clip-path` (or border-radius)
// rule applied to a 40×40 box. Using clip-path lets us keep one HTML
// template and just swap the polygon.
//
//   singer    = circle           (round)
//   producer  = hexagon          (knob)
//   musician  = squircle         (rounded-square — instrument body)
//   writer    = diamond / rhombus
//   other     = pentagon (star-like)
//
// The shape difference is intentional: color alone is not accessible enough.
export const CATEGORY_CLIP: Record<MarkerCategory, string> = {
  singer:   '',   // perfect circle handled via border-radius
  producer: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
  musician: '',   // rounded-square handled via border-radius
  writer:   'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  other:    'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)',
}

// Some shapes need extra border-radius rules even after clip-path.
export const CATEGORY_RADIUS: Record<MarkerCategory, string> = {
  singer:   '50%',
  producer: '6px',
  musician: '20%',
  writer:   '6px',
  other:    '6px',
}

export function categoryOf(tags: string[]): MarkerCategory {
  for (const cat of ['singer', 'producer', 'musician', 'writer'] as const) {
    if (tags.some((t) => CATEGORY_KEYWORDS[cat].some((k) => t.includes(k)))) return cat
  }
  return 'other'
}

/**
 * Escape a value for use as the body of an HTML *text node* or as
 * the value of an HTML *attribute* (single- or double-quoted).
 *
 * v0.11.74 — extended the escape set to include `'`. Earlier the
 * function escaped only `& < > "`. That left attributes quoted with
 * single quotes (e.g. `style="background:url('...')"` — the URL
 * itself sits inside an attribute that's double-quoted, but the
 * inner `url('...')` uses SINGLE quotes; a `'` in the embedded
 * value would break out of the inner string) and any future
 * single-quoted HTML attribute (`href='...'`) vulnerable to an
 * input containing `'`.
 *
 * THIS FUNCTION IS NOT ENOUGH FOR:
 *
 *   - **CSS contexts** (`style="background:url('${value}')"`,
 *     `style="color:${value}"`). Even with `'` escaped, the CSS
 *     parser interprets schemes like `javascript:` and the `url()`
 *     function accepts any URL. CSS embedding REQUIRES an additional
 *     scheme/structure check via `safeUrlForCss()` below.
 *
 *   - **JavaScript embedding** (`onclick="doStuff('${value}')"`,
 *     `<script>${value}</script>`). These should be replaced with
 *     DOM-level event listeners (Leaflet's `popupopen` event), not
 *     baked into the string. This file does not currently do any
 *     JS embedding — keep it that way.
 *
 *   - **URL/path components**. Use `encodeURIComponent()` for query
 *     params and path segments.
 *
 * In short: text + attributes are covered; CSS and JS are not.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

/**
 * Validate a URL for embedding inside a CSS `url()` function.
 *
 * Returns the original URL if it begins with `https://` or `/`,
 * otherwise returns an empty string. This blocks `javascript:`,
 * `data:`, `file:`, and any non-https-origin redirect that could
 * be used to load arbitrary content as a background image (which
 * could leak referer / IP / read responses via CSP bypass).
 *
 * The HTTP scheme is rejected on purpose — every image we generate
 * via Supabase Storage publicUrl() comes back as HTTPS, and we
 * don't want a downgrade vector.
 *
 * Scheme-relative URLs (`//host/...`) are rejected (v0.11.86): the
 * browser resolves them against the page scheme, so `//evil.example`
 * becomes `https://evil.example` and would slip past the site-relative
 * branch. `/\host` is rejected for the same reason — browsers normalise
 * the backslash to a slash in special-scheme URLs.
 *
 * The returned value still must pass through `escapeHtml()` before
 * being inserted into the HTML attribute that wraps the `url()`.
 */
export function safeUrlForCss(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return ''
  if (raw.startsWith('https://')) return raw
  if (raw.startsWith('//') || raw.startsWith('/\\')) return ''
  if (raw.startsWith('/')) return raw
  return ''
}

/** Build the inner HTML of a marker (the colored shape + the inline icon). */
export function buildMarkerHtml(cat: MarkerCategory): string {
  const clipStyle = CATEGORY_CLIP[cat] ? `clip-path:${CATEGORY_CLIP[cat]};` : ''
  return `
    <div style="
      position:relative;
      width:40px;height:40px;
      display:flex;align-items:center;justify-content:center;
      filter: drop-shadow(0 0 8px ${CATEGORY_GLOW[cat]});
    ">
      <div style="
        position:absolute;inset:0;
        background:${CATEGORY_GRADIENT[cat]};
        border-radius:${CATEGORY_RADIUS[cat]};
        ${clipStyle}
        border:2px solid rgba(255,255,255,0.55);
        box-sizing:border-box;
      "></div>
      <div style="position:relative;z-index:1;display:flex;align-items:center;justify-content:center;">
        ${CATEGORY_ICON[cat]}
      </div>
    </div>`
}

// A filled "person" glyph used ONLY for the current user's own marker.
export const SELF_MARKER_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`

/**
 * Build the inner HTML of the CURRENT USER's OWN marker.
 *
 * This is intentionally NOT derived from the creator's category, tags, or any
 * other profile attribute — so it stays unmistakably distinct from every other
 * marker even when another creator shares the same expertise/looking-for tags.
 * It differs on every axis at once: bigger size, a pulsing halo, a solid white
 * ring, the fixed brand cyan→violet gradient, a person glyph, and an "אני"
 * (me) label pill. The self-marker is also rendered OUTSIDE the cluster group
 * (see the markers effect) so it never collapses into a cluster badge.
 *
 * v0.11.58 — accepts the localized "me" label as a parameter so it flips
 * with the active locale ("אני" / "Me"). Static at module scope, called
 * from the markers effect.
 */
export function buildSelfMarkerHtml(meLabel: string): string {
  return `
    <div style="
      position:relative;
      width:56px;height:56px;
      display:flex;align-items:center;justify-content:center;
    ">
      <div style="
        position:absolute;top:7px;left:7px;width:42px;height:42px;border-radius:50%;
        background:rgba(0,229,255,0.45);
        animation:pulse-ring 2s ease-out infinite;
      "></div>
      <div style="
        position:relative;width:40px;height:40px;border-radius:50%;
        background:linear-gradient(135deg, #00E5FF, #A855F7);
        border:3px solid #ffffff;
        box-shadow:0 0 14px rgba(0,229,255,0.9), 0 0 26px rgba(168,85,247,0.6), 0 2px 6px rgba(0,0,0,0.35);
        display:flex;align-items:center;justify-content:center;
        box-sizing:border-box;
      ">
        ${SELF_MARKER_ICON}
      </div>
      <div style="
        position:absolute;bottom:-3px;left:50%;transform:translateX(-50%);
        background:#ffffff;color:#0A0A12;
        font-family:Heebo,sans-serif;font-weight:800;font-size:9px;line-height:1;
        padding:2px 8px;border-radius:999px;
        box-shadow:0 1px 4px rgba(0,0,0,0.45);
        white-space:nowrap;
      ">${escapeHtml(meLabel)}</div>
    </div>`
}

/**
 * Labels passed into the popup HTML builder. Resolved by the React
 * component (which has access to `useTranslation()`) and threaded
 * through so the popup itself stays a string-returning helper.
 *
 * v0.11.57 — introduced when localizing the popup. Earlier the HTML
 * had Hebrew literals (מומחיות / מחפש/ת / פרופיל / שלח הודעה /
 * התחבר/י ליצירת קשר) baked into the template; this prop bag is
 * the bridge that lets the popup mirror the rest of the i18n system.
 */
export interface PopupLabels {
  expertise: string
  lookingFor: string
  profile: string
  sendMessage: string
  signInToContact: string
  signInToContactTooltip: string
  /** v0.11.119 — heading of the creator's open calls (m025). */
  openCall?: string
}

export function buildPopupHtml(
  creator: MapCreator,
  isAuthenticated: boolean,
  currentUserId: string | null | undefined,
  /** Active document direction. Threaded through so the popup container
   *  reads RTL on a Hebrew page and LTR on an English page. */
  dir: 'rtl' | 'ltr',
  labels: PopupLabels,
  /** v0.11.75 — active locale, threaded through so the popup's three
   *  internal hrefs (`/pro/<username>`, `/inbox?to=…`, `/?auth=login…`)
   *  resolve to the same-language URL the user is on. Leaflet popups
   *  are HTML strings injected into the DOM, not React `<Link>` nodes,
   *  so the locale prefix has to be applied here at template time
   *  rather than via the `<LLink>` client wrapper. */
  locale: LocaleCode,
): string {
  const name = escapeHtml(creator.display_name || creator.username)
  const loc = creator.city || creator.map_location_label
  const bio = creator.bio
    ? escapeHtml(creator.bio.length > 100 ? creator.bio.slice(0, 100) + '...' : creator.bio)
    : ''
  // v0.11.119 (§0.11.119-A) — role names follow the page language.
  const expertise = (creator.expertise_tags || []).slice(0, 6).map((tag) => localizeRole(tag, locale))
  const lookingFor = (creator.looking_for_tags || []).slice(0, 6).map((tag) => localizeRole(tag, locale))
  // v0.11.119 — open calls on the creator's songs (m025): song + roles.
  const openCalls = (creator.open_calls || []).slice(0, 3)

  // The guest CTA carries:
  //   - auth=login          (open the modal in "login" tab)
  //   - reason=contact      (cyan informational banner explaining the gate)
  //   - to=<creator id>     (so we can deep-link the inbox after the user
  //                          finishes signing in; the inbox page reads `to`)
  // v0.11.57 — `direction:rtl` baked into the outer div was replaced with
  // `direction:${dir}` so the popup mirrors the rest of the UI when the
  // user is in English mode. Inner labels (מומחיות / מחפש/ת / ...) are
  // now passed in via `labels` rather than hardcoded.
  // v0.11.74 — CSS embedding of `avatar_url` goes through two
  // guards: (1) `safeUrlForCss()` rejects anything that isn't an
  // https:// or relative-path URL (no `javascript:` / `data:` /
  // `file:`); (2) `escapeHtml()` then escapes any `'` so a URL
  // with embedded quotes can't break out of the inner `url('...')`.
  // v0.11.75 — `localePath()` applied to all three href strings so
  // an English user on `/en/map` sees `/en/pro/<u>` / `/en/inbox?to=…`
  // / `/en/?auth=login…` instead of falling back to the Hebrew root.
  const safeAvatarUrl = safeUrlForCss(creator.avatar_url)
  const profileHref = localePath(`/pro/${encodeURIComponent(creator.username)}`, locale)
  const inboxHref = localePath(`/inbox?to=${creator.id}`, locale)
  const guestHref = localePath(`/?auth=login&reason=contact&to=${creator.id}`, locale)
  return `
    <div style="font-family:Heebo,sans-serif;direction:${dir};min-width:220px;max-width:280px">
      ${safeAvatarUrl ? `<div style="width:100%;height:120px;background:url('${escapeHtml(safeAvatarUrl)}') center/cover;border-radius:8px;margin-bottom:8px"></div>` : ''}
      <div style="font-weight:700;font-size:16px;color:#fff;margin-bottom:4px">${name}</div>
      ${loc ? `<div style="color:rgba(255,255,255,0.7);font-size:12px;margin-bottom:8px">📍 ${escapeHtml(loc)}</div>` : ''}
      ${bio ? `<div style="color:rgba(255,255,255,0.82);font-size:13px;margin-bottom:8px;line-height:1.4">${bio}</div>` : ''}
      ${expertise.length ? `
        <div style="margin-bottom:8px">
          <div style="color:rgba(0,229,255,0.8);font-size:10px;font-weight:600;margin-bottom:4px">${escapeHtml(labels.expertise)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${expertise.map((t) => `<span style="background:rgba(0,229,255,0.15);color:#00E5FF;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${escapeHtml(t)}</span>`).join('')}</div>
        </div>` : ''}
      ${lookingFor.length ? `
        <div style="margin-bottom:12px">
          <div style="color:#C4B5FD;font-size:10px;font-weight:600;margin-bottom:4px">${escapeHtml(labels.lookingFor)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${lookingFor.map((t) => `<span style="background:rgba(168,85,247,0.15);color:#D8B4FE;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${escapeHtml(t)}</span>`).join('')}</div>
        </div>` : ''}
      ${openCalls.length ? `
        <div style="margin-bottom:12px;padding:8px;border-radius:10px;background:rgba(252,211,77,0.08);border:1px solid rgba(252,211,77,0.3)">
          <div style="color:#FDE68A;font-size:10px;font-weight:700;margin-bottom:4px">📣 ${escapeHtml(labels.openCall ?? '')}</div>
          ${openCalls.map((c) => `<div style="font-size:12px;line-height:1.4;margin-bottom:2px"><a href="${escapeHtml(localePath(`/songs/${encodeURIComponent(c.songId)}`, locale))}" target="_blank" rel="noopener" style="color:#fff;font-weight:600;text-decoration:underline">${escapeHtml(c.title)}</a><span style="color:rgba(255,255,255,0.75)"> — ${escapeHtml(c.roles.map((r) => localizeRole(r, locale)).join(' · '))}</span></div>`).join('')}
        </div>` : ''}
      <div style="display:flex;gap:6px;margin-top:12px">
        <a href="${escapeHtml(profileHref)}" target="_blank" rel="noopener" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.15);border:1px solid rgba(0,229,255,0.3);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">${escapeHtml(labels.profile)}</a>
        ${isAuthenticated && currentUserId !== creator.id
          ? `<a href="${escapeHtml(inboxHref)}" target="_blank" rel="noopener" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(168,85,247,0.15);border:1px solid rgba(168,85,247,0.3);color:#D8B4FE;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">${escapeHtml(labels.sendMessage)}</a>`
          : !isAuthenticated
          ? `<a href="${escapeHtml(guestHref)}" title="${escapeHtml(labels.signInToContactTooltip)}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:11px;font-weight:600">${escapeHtml(labels.signInToContact)}</a>`
          : ''}
      </div>
    </div>`
}

/** Cluster icon — counts neighbours and shows a glowing glassy badge. */
export function buildClusterHtml(count: number): string {
  // Size scales gently with cluster population for visual rhythm.
  let size = 40
  if (count >= 10) size = 48
  if (count >= 25) size = 56
  if (count >= 100) size = 64
  return `
    <div style="
      width:${size}px;height:${size}px;
      border-radius:50%;
      background:linear-gradient(135deg, rgba(0,229,255,0.92), rgba(168,85,247,0.92));
      border:2px solid rgba(255,255,255,0.7);
      box-shadow:0 0 18px rgba(0,229,255,0.55), 0 0 32px rgba(168,85,247,0.35);
      display:flex;align-items:center;justify-content:center;
      color:white;font-weight:800;font-size:${size >= 56 ? 16 : 14}px;
      font-family:Heebo,sans-serif;
      backdrop-filter: blur(4px);
    ">${count}</div>`
}
