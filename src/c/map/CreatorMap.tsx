'use client'

/**
 * CreatorMap — the public networking map.
 *
 * 0.11.31 changes:
 *   1. Markers are now CLUSTERED via `leaflet.markercluster`. This keeps the
 *      Israeli map readable as more creators join — areas like the Tel Aviv
 *      metro would otherwise become a stack of overlapping dots.
 *   2. Each category (singer / producer / musician / writer / other) gets a
 *      distinct SHAPE *and* color, not just color — so the map remains
 *      readable for color-blind users and at small zoom levels.
 *   3. The legend below the map reflects the new shape language.
 *   4. The guest "Send Message" call-to-action now carries `reason=contact`
 *      (and the target `to=<id>`) so the AuthModal opens with a Hebrew
 *      explanation of why registration is required.
 *
 * Note: `leaflet.markercluster` is a side-effecting Leaflet plugin — importing
 * it attaches `L.markerClusterGroup`. We import it AFTER `import('leaflet')`
 * resolves so the plugin sees the same L instance Leaflet exports.
 */

import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import type { MapCreator } from '@/t/database'
import {
  MapFilters,
  type DistanceFilterState,
  type DistanceCenterSource,
  DISTANCE_RADIUS_DEFAULT_KM,
} from './MapFilters'
import { MapSearch } from './MapSearch'
import { SetLocationModal } from './SetLocationModal'
import { AddToTeamMenu } from './AddToTeamMenu'
import type { MapTeamHandlers } from './MapPageClient'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { createClient } from '@/lib/sb/client'
import { haversineDistanceKm } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import {
  MapPin,
  User,
  Search,
  MessageCircle,
  MousePointerClick,
  Trash2,
  Crosshair,
  UserPlus,
  Lock,
} from 'lucide-react'

interface CreatorMapProps {
  creators: MapCreator[]
  currentUserId?: string | null
  isAuthenticated?: boolean
  // The current signed-in user's own map location (if they've placed a
  // pin on the map). Passed through to MapFilters so the "סינון לפי
  // מרחק → מהמיקום שלי בפרופיל" option is only enabled when there's
  // actually a saved location to use as the reference point.
  currentUserMapLocation?: { lat: number; lng: number; label: string | null } | null
  /**
   * Team mutation handlers + the user's current teams. NULL for guests
   * (no teams feature). When provided, each creator row in the right-side
   * list gets a "+ לצוות" button that opens an <AddToTeamMenu />.
   * The handlers themselves originate in <MapPageClient />.
   */
  teamHandlers?: MapTeamHandlers | null
}

type MarkerCategory = 'singer' | 'producer' | 'musician' | 'writer' | 'other'

const CATEGORY_KEYWORDS: Record<Exclude<MarkerCategory, 'other'>, string[]> = {
  singer: ['זמר', 'זמרת', 'ווקליסט', 'קולות', 'בק-וקאל', 'וקאל'],
  producer: ['מפיק', 'הפקה', 'הנדסת סאונד', 'עורך', 'מיקס', 'מאסטרינג'],
  musician: ['נגן', 'מוזיקאי', 'גיטריסט', 'תופ', 'בס', 'קליד', 'פסנתר', 'כנר', 'תווים'],
  writer: ['כותב', 'מילים', 'מלחין', 'מחבר', 'יוצר'],
}

// Distinct gradient PER category. Color is one half of the symbology; shape
// is the other half (defined in MARKER_SHAPE_HTML below).
const CATEGORY_GRADIENT: Record<MarkerCategory, string> = {
  singer:   'linear-gradient(135deg, #00E5FF, #0BA5FF)',
  producer: 'linear-gradient(135deg, #A855F7, #7E22CE)',
  musician: 'linear-gradient(135deg, #AAFF00, #84CC16)',
  writer:   'linear-gradient(135deg, #FFB800, #F59E0B)',
  other:    'linear-gradient(135deg, #00E5FF, #A855F7)',
}

// Glow color (slightly desaturated version of the gradient peak) — used in
// box-shadow so the marker looks like it's emitting light.
const CATEGORY_GLOW: Record<MarkerCategory, string> = {
  singer:   'rgba(0,229,255,0.55)',
  producer: 'rgba(168,85,247,0.55)',
  musician: 'rgba(170,255,0,0.55)',
  writer:   'rgba(255,184,0,0.55)',
  other:    'rgba(255,255,255,0.40)',
}

// v0.11.58 — label maps to dictionary keys so they flip per locale.
// CATEGORY_KEYWORDS above stay Hebrew (they match against stored
// Hebrew text in DB).
const CATEGORY_LABEL_KEY: Record<MarkerCategory, string> = {
  singer:   'map.cat_singer',
  producer: 'map.cat_producer',
  musician: 'map.cat_musician',
  writer:   'map.cat_writer',
  other:    'map.cat_other',
}

// A small inline-SVG icon per category, sized to sit inside the shape.
const CATEGORY_ICON: Record<MarkerCategory, string> = {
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
const CATEGORY_CLIP: Record<MarkerCategory, string> = {
  singer:   '',   // perfect circle handled via border-radius
  producer: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
  musician: '',   // rounded-square handled via border-radius
  writer:   'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  other:    'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)',
}

// Some shapes need extra border-radius rules even after clip-path.
const CATEGORY_RADIUS: Record<MarkerCategory, string> = {
  singer:   '50%',
  producer: '6px',
  musician: '20%',
  writer:   '6px',
  other:    '6px',
}

function categoryOf(tags: string[]): MarkerCategory {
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
function escapeHtml(s: string): string {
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
 * The returned value still must pass through `escapeHtml()` before
 * being inserted into the HTML attribute that wraps the `url()`.
 */
function safeUrlForCss(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return ''
  if (raw.startsWith('https://') || raw.startsWith('/')) return raw
  return ''
}

/** Build the inner HTML of a marker (the colored shape + the inline icon). */
function buildMarkerHtml(cat: MarkerCategory): string {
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
const SELF_MARKER_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`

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
 */
/**
 * Build the self-marker pill. v0.11.58 — accepts the localized "me"
 * label as a parameter so it flips with the active locale ("אני" /
 * "Me"). Static at module scope, called from the markers effect.
 */
function buildSelfMarkerHtml(meLabel: string): string {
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
interface PopupLabels {
  expertise: string
  lookingFor: string
  profile: string
  sendMessage: string
  signInToContact: string
  signInToContactTooltip: string
}

function buildPopupHtml(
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
  const expertise = (creator.expertise_tags || []).slice(0, 6)
  const lookingFor = (creator.looking_for_tags || []).slice(0, 6)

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
          <div style="color:rgba(168,85,247,0.8);font-size:10px;font-weight:600;margin-bottom:4px">${escapeHtml(labels.lookingFor)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${lookingFor.map((t) => `<span style="background:rgba(168,85,247,0.15);color:#A855F7;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${escapeHtml(t)}</span>`).join('')}</div>
        </div>` : ''}
      <div style="display:flex;gap:6px;margin-top:12px">
        <a href="${escapeHtml(profileHref)}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.15);border:1px solid rgba(0,229,255,0.3);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">${escapeHtml(labels.profile)}</a>
        ${isAuthenticated && currentUserId !== creator.id
          ? `<a href="${escapeHtml(inboxHref)}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(168,85,247,0.15);border:1px solid rgba(168,85,247,0.3);color:#A855F7;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">${escapeHtml(labels.sendMessage)}</a>`
          : !isAuthenticated
          ? `<a href="${escapeHtml(guestHref)}" title="${escapeHtml(labels.signInToContactTooltip)}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:11px;font-weight:600">${escapeHtml(labels.signInToContact)}</a>`
          : ''}
      </div>
    </div>`
}

/** Cluster icon — counts neighbours and shows a glowing glassy badge. */
function buildClusterHtml(count: number): string {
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

export function CreatorMap({ creators, currentUserId, isAuthenticated, currentUserMapLocation, teamHandlers }: CreatorMapProps) {
  // ── i18n bootstrap (v0.11.57) ───────────────────────────────────────
  // `dir` flows into the popup HTML builder so the popup container
  // mirrors the page direction (was hardcoded `direction:rtl`). The
  // `labels` bag carries the five popup strings that used to be Hebrew
  // literals inside the template — now sourced from the dictionary so
  // they flip automatically when the user switches language.
  //
  // Memoised on `dir` + `t` (both stable per locale — `t` is a
  // useCallback inside I18nProvider) so the marker-rebuild effect's
  // dependency list doesn't churn on every render.
  const { t, dir, locale } = useTranslation()
  const popupLabels = useMemo(
    () => ({
      expertise: t('map.popup_expertise'),
      lookingFor: t('map.popup_looking_for'),
      profile: t('map.popup_profile'),
      sendMessage: t('map.popup_send_message'),
      signInToContact: t('map.popup_sign_in_to_contact'),
      signInToContactTooltip: t('map.popup_sign_in_to_contact_tooltip'),
    }),
    [t]
  )

  const mapRef = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clusterGroupRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersByIdRef = useRef<Record<string, any>>({})
  // The current user's own marker is kept OUTSIDE the cluster group (added
  // straight to the map) so it's always individually visible and never merged
  // into a cluster badge. Tracked separately so we can remove it on rebuild.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const selfMarkerRef = useRef<any>(null)
  // Distance filter overlay layers — kept in refs so we can remove + redraw
  // them without rebuilding the whole marker layer when the radius / center
  // changes. The circle is the radius visualisation; the marker is the
  // crosshair pin sitting at the reference point.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const distanceCircleRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const distanceCenterMarkerRef = useRef<any>(null)
  // 0.11.42 — fitBounds budget. The markers effect used to call
  // map.fitBounds EVERY time filteredCreators changed (radius slider drag,
  // tag toggle, distance source switch — all triggered new array
  // references via useMemo, even when the underlying coordinates were
  // unchanged). The constant pan+zoom animations:
  //   (a) made the map feel out of control while the user was still
  //       interacting with the filter panel;
  //   (b) repeatedly invalidated the tile fetch queue, occasionally
  //       leaving a partially-rendered (apparently "black") tile pane
  //       when the new viewport's tiles hadn't downloaded yet.
  // This ref flips to true once we've fit bounds to the INITIAL creator
  // set; after that we only re-fit when the user explicitly clears all
  // filters (via handleClearFilters), or when the dataset shape changes
  // in a way that genuinely warrants re-framing (new external `creators`
  // prop). Within-session filter toggles leave the viewport alone.
  const hasInitiallyFitRef = useRef(false)
  // Bumped by handleClearFilters to request a one-shot re-fit on the
  // NEXT markers-effect run. Reading this in the effect keeps the
  // re-fit synchronous with the marker rebuild (no second flicker).
  const requestRefitRef = useRef(false)

  // Becomes true once the (async) Leaflet map + markercluster plugin are fully
  // initialized. Without this gate the markers effect runs before the cluster
  // group exists and never re-runs — the same race we hit in 0.11.30.
  const [mapReady, setMapReady] = useState(false)

  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])
  const [selectedLookingFor, setSelectedLookingFor] = useState<string[]>([])
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null)
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null)
  const [removing, setRemoving] = useState(false)

  // Per-row "+ לצוות" menu state (0.11.41). `teamMenuFor` holds the
  // creator the menu was opened for AND the anchor's bounding rect so
  // <AddToTeamMenu /> can position itself. NULL = menu closed.
  const [teamMenuFor, setTeamMenuFor] = useState<{
    creator: MapCreator
    anchorRect: DOMRect
  } | null>(null)
  const handleCloseTeamMenu = useCallback(() => setTeamMenuFor(null), [])
  // Bound handlers — AddToTeamMenu expects (teamId, creatorId) signatures,
  // and we want to no-op cleanly if the menu somehow opens for a guest.
  const handleAddToTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.addCreatorToTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleRemoveFromTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.removeCreatorFromTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleCreateTeamAndAdd = useCallback(
    async (teamName: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.createTeamAndAddCreator(teamName, creatorId)
    },
    [teamHandlers],
  )

  const [isSetLocationModalOpen, setIsSetLocationModalOpen] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null)

  // ─── Distance filter state (0.11.40) ───
  // The whole filter is a self-contained, off-by-default control. Toggling
  // it on doesn't reposition / re-zoom the map — it only filters which
  // creators show up in the markers + list. Visual feedback is the
  // translucent circle and crosshair marker drawn over the map.
  const [distance, setDistance] = useState<DistanceFilterState>({
    source: 'none',
    center: null,
    radiusKm: DISTANCE_RADIUS_DEFAULT_KM,
  })
  // "Pick mode" — when true, the NEXT map click sets the distance
  // reference point instead of opening the SetLocationModal. Kept in a
  // ref alongside the state so the click handler (registered once in the
  // init effect) can read the current value without forcing a full
  // map re-init each time the user toggles the mode.
  const [isPickingDistanceCenter, setIsPickingDistanceCenter] = useState(false)
  const isPickingDistanceCenterRef = useRef(false)
  useEffect(() => {
    isPickingDistanceCenterRef.current = isPickingDistanceCenter
  }, [isPickingDistanceCenter])

  const canPlace = !!(isAuthenticated && currentUserId)
  const isOnMap = !!currentUserId && creators.some((c) => c.id === currentUserId)

  const { allExpertiseTags, allLookingForTags } = useMemo(() => {
    const expertiseSet = new Set<string>()
    const lookingForSet = new Set<string>()
    creators.forEach((creator) => {
      creator.expertise_tags?.forEach((tag) => expertiseSet.add(tag))
      creator.looking_for_tags?.forEach((tag) => lookingForSet.add(tag))
    })
    return {
      allExpertiseTags: Array.from(expertiseSet).sort(),
      allLookingForTags: Array.from(lookingForSet).sort(),
    }
  }, [creators])

  const filteredCreators = useMemo(() => {
    // Pre-compute distance filter readiness once so we don't redo the
    // ternary for every creator. The distance filter only applies when
    // a source is selected AND a center exists — without those, every
    // creator passes the distance test.
    const distanceActive =
      distance.source !== 'none' &&
      distance.center !== null &&
      Number.isFinite(distance.center.lat) &&
      Number.isFinite(distance.center.lng)

    const noTagFilters =
      selectedExpertise.length === 0 && selectedLookingFor.length === 0
    if (noTagFilters && !distanceActive) return creators

    return creators.filter((creator) => {
      const matchesExpertise =
        selectedExpertise.length === 0 ||
        selectedExpertise.some((tag) => creator.expertise_tags?.includes(tag))
      const matchesLookingFor =
        selectedLookingFor.length === 0 ||
        selectedLookingFor.some((tag) => creator.looking_for_tags?.includes(tag))
      if (!matchesExpertise || !matchesLookingFor) return false

      if (distanceActive) {
        const km = haversineDistanceKm(
          distance.center!.lat,
          distance.center!.lng,
          creator.map_lat,
          creator.map_lng,
        )
        if (!(km <= distance.radiusKm)) return false
      }
      return true
    })
  }, [creators, selectedExpertise, selectedLookingFor, distance])

  // ─── Initialize map + markercluster plugin once ─────────────────
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')

      // Resolve the actual Leaflet object. Webpack/turbopack wrap CJS modules
      // imported via dynamic ESM in a namespace where `default` holds the
      // original CJS exports; properties on the namespace are SNAPSHOTTED at
      // module init time, so anything added later (e.g. by a plugin's side
      // effect) lives only on `default`. We unwrap to get the live object.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')

      // CRITICAL: leaflet.markercluster@1.5.3 does NOT `require('leaflet')`.
      // Its UMD wrapper passes only `exports` to the factory and references
      // `L` as a FREE VARIABLE — i.e., it reads the global `window.L`. If
      // the global isn't set the script throws `ReferenceError: L is not
      // defined` on its first statement, init aborts after the tiles render,
      // and the map looks alive but never gets markers (`mapReady` stays
      // false) — and `mapInstanceRef.current` stays null, which also breaks
      // the city search's flyTo. Setting `window.L` before the import is
      // the fix. (Don't replace an existing window.L if some other plugin
      // already populated it.)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (typeof window !== 'undefined' && !(window as any).L) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(window as any).L = L
      }
      await import('leaflet.markercluster')

      if (cancelled || !mapRef.current) return

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })

      const map = L.map(mapRef.current, { center: [31.5, 34.8], zoom: 8, zoomControl: true })
      // Dark basemap raster tiles. The CartoDB "Dark Matter" basemap STYLE is
      // served from `/dark_all/` for raster (PNG) tiles — the `/dark_matter/`
      // path only exists as a Mapbox-GL vector style.json and returns 404 for
      // raster PNGs, which is exactly what happened in 0.11.37: tiles never
      // loaded and the map went pitch black. Canonical CARTO docs (raster
      // basemap-styles) list `dark_all`, `dark_nolabels`, `dark_only_labels`
      // as the only valid raster paths for the dark family.
      // The slate aesthetic comes from the CSS filter on `.leaflet-tile-pane`
      // (see globals.css) — it lifts the near-black base of `dark_all` up to
      // a slate ≈#202028 so the dark-glass overlays float naturally.
      //
      // 0.11.42 explicit-subdomains fix:
      //   The previous tileLayer call relied on Leaflet's DEFAULT `subdomains:
      //   'abc'` fallback. CartoDB CDN serves the basemap from a/b/c/d, and
      //   leaflet.markercluster + the distance-filter useEffect race triggered
      //   a scenario where the cluster of tiles around the filter's circle
      //   stayed pinned to a single subdomain — that subdomain's per-host
      //   request quota would hit the browser's HTTP/1.1 concurrency cap
      //   (typically 6) and the next batch of tiles after radius re-fit would
      //   stall, leaving the tile pane apparently "black" until a manual pan
      //   or zoom retriggered the queue. Setting `subdomains: 'abcd'` makes
      //   the round-robin use all four hosts and the tiles always finish.
      //   We also pass `errorTileUrl: ''` so any single 404 just shows blank
      //   transparent (the slate placeholder underneath) rather than a broken
      //   image icon that would amplify the "black map" symptom.
      const tileLayer = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        {
          attribution: '©OpenStreetMap ©CartoDB',
          subdomains: 'abcd',
          maxZoom: 19,
          // Empty transparent fallback — keeps the slate placeholder visible
          // for any 404 rather than a broken-image icon.
          errorTileUrl:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
          crossOrigin: true,
        },
      )
      tileLayer.addTo(map)

      // Defensive: when the user opens the filter panel or resizes the
      // browser, the map container's `clientWidth/Height` can momentarily
      // disagree with Leaflet's cached size — the symptom is a partially
      // black tile pane until the next pan. `invalidateSize()` forces
      // Leaflet to re-measure. We listen on the window AND on tile-load
      // errors so the queue resumes after a transient network failure.
      const onResize = () => map.invalidateSize({ animate: false })
      window.addEventListener('resize', onResize)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(tileLayer as any).on('tileerror', () => {
        // A single failed tile shouldn't matter, but if SEVERAL fail
        // back-to-back (network flap, ad-blocker, regional CDN hiccup),
        // try once more by re-redrawing. tileLayer.redraw() is cheap.
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(tileLayer as any).redraw()
        } catch {
          /* swallow — best-effort */
        }
      })
      // Stash the cleanup on the map instance so the outer effect's
      // cleanup can remove it without an extra ref.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(map as any).__cleanupResize = () =>
        window.removeEventListener('resize', onResize)

      // Click handler — registered UNCONDITIONALLY (0.11.40). Two modes now
      // share the click event:
      //   1. Distance-filter pick mode: when the user picked "בחר/י נקודה
      //      על המפה" in the filter panel, the next click should set the
      //      distance reference point (works for guests + auth users alike).
      //   2. Drop-my-pin mode: an authenticated user clicking anywhere on
      //      the map (when NOT in distance-pick mode) opens SetLocationModal
      //      to place / move their own pin on the map.
      // The flag is read from a ref so toggling pick mode never forces the
      // whole map to re-init (which would also drop the cluster group and
      // every marker). `canPlace` is captured at init time and decides
      // whether the auth-only fallback fires.
      map.on('click', (e: unknown) => {
        const event = e as { latlng: { lat: number; lng: number } }
        if (isPickingDistanceCenterRef.current) {
          // Set the distance reference point; clear pick mode.
          setDistance((prev) => ({
            ...prev,
            // Source is already 'picked' (the panel button enters pick mode
            // only after switching source) — but we set it explicitly so a
            // click in pick mode is always self-consistent.
            source: 'picked',
            center: { lat: event.latlng.lat, lng: event.latlng.lng },
          }))
          setIsPickingDistanceCenter(false)
          return
        }
        if (canPlace) {
          setPendingLocation({ lat: event.latlng.lat, lng: event.latlng.lng })
          setIsSetLocationModalOpen(true)
        }
      })

      // Hover hint — also unconditional (0.11.40). The hint text is chosen
      // at render time based on the current pick-mode / canPlace state.
      map.on('mousemove', (e: unknown) => {
        const event = e as { containerPoint: { x: number; y: number } }
        setHoverPoint({ x: event.containerPoint.x, y: event.containerPoint.y })
      })
      map.on('mouseout', () => setHoverPoint(null))

      // Defensive guard — if for any reason markercluster failed to attach
      // (rare, but a future bundler change could break it), fall back to a
      // plain layer group so the map at least shows markers. Better than the
      // entire init aborting and leaving an empty map.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const clusterGroup = typeof (L as any).markerClusterGroup === 'function'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? (L as any).markerClusterGroup({
            chunkedLoading: true,
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            maxClusterRadius: 50,
            disableClusteringAtZoom: 14,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            iconCreateFunction: (cluster: any) => {
              return L.divIcon({
                html: buildClusterHtml(cluster.getChildCount()),
                className: 'creator-cluster',
                iconSize: [40, 40],
                iconAnchor: [20, 20],
              })
            },
          })
        : L.layerGroup()

      map.addLayer(clusterGroup)

      clusterGroupRef.current = clusterGroup
      mapInstanceRef.current = map
      setMapReady(true)
    })()

    return () => {
      cancelled = true
      if (mapInstanceRef.current) {
        // 0.11.42 — run the window-resize listener cleanup we stashed
        // during init. Done BEFORE map.remove() so the listener can't
        // fire against a half-destroyed map.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cleanupResize = (mapInstanceRef.current as any).__cleanupResize
        if (typeof cleanupResize === 'function') cleanupResize()
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
        clusterGroupRef.current = null
        markersByIdRef.current = {}
        selfMarkerRef.current = null
        // 0.11.40 — also clear the distance overlay refs; they hang off the
        // same Leaflet map instance and would dangle to a destroyed map.
        distanceCircleRef.current = null
        distanceCenterMarkerRef.current = null
      }
      setMapReady(false)
    }
  }, [canPlace])

  // ─── Rebuild markers when the filtered set changes (and on first ready) ─
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !clusterGroupRef.current) return

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
      if (cancelled) return

      clusterGroupRef.current.clearLayers()
      markersByIdRef.current = {}
      if (selfMarkerRef.current) {
        mapInstanceRef.current.removeLayer(selfMarkerRef.current)
        selfMarkerRef.current = null
      }

      filteredCreators.forEach((creator) => {
        if (!Number.isFinite(creator.map_lat) || !Number.isFinite(creator.map_lng)) return

        const isSelf = !!currentUserId && creator.id === currentUserId
        const cat = categoryOf(creator.expertise_tags || [])

        const icon = L.divIcon({
          html: isSelf ? buildSelfMarkerHtml(t('map.self_marker_label')) : buildMarkerHtml(cat),
          className: isSelf ? 'creator-marker creator-marker-self' : 'creator-marker',
          iconSize: isSelf ? [56, 56] : [40, 40],
          iconAnchor: isSelf ? [28, 28] : [20, 20],
        })

        const popup = L.popup({ className: 'creator-popup', maxWidth: 300, minWidth: 220 }).setContent(
          // v0.11.57 — pass `dir` + `popupLabels` so the popup renders
          // in the active language and reading direction. See the
          // `PopupLabels` interface and `buildPopupHtml` above.
          // v0.11.75 — `locale` threaded so the three popup hrefs
          // (profile, inbox, guest sign-in) resolve to the same-language
          // URL the user is on.
          buildPopupHtml(creator, !!isAuthenticated, currentUserId, dir, popupLabels, locale)
        )

        const marker = L.marker([creator.map_lat, creator.map_lng], { icon }).bindPopup(popup)
        marker.on('click', () => setSelectedCreatorId(creator.id))
        if (isSelf) {
          // Outside the cluster + raised z-index → the user's own pin is always
          // on top and never hidden inside a collapsed cluster.
          marker.setZIndexOffset(1000)
          marker.addTo(mapInstanceRef.current)
          selfMarkerRef.current = marker
        } else {
          clusterGroupRef.current.addLayer(marker)
        }
        markersByIdRef.current[creator.id] = marker
      })

      if (filteredCreators.length > 0) {
        // 0.11.42 — fitBounds budget. See hasInitiallyFitRef / requestRefitRef
        // comments at the top of the component. We only auto-fit:
        //   (a) on the FIRST render after the map is ready, so the initial
        //       view frames the entire creator set rather than the seeded
        //       Israel-wide [31.5, 34.8] zoom-8 view, AND
        //   (b) whenever the user explicitly clears all filters (which
        //       flips requestRefitRef so the next run re-frames the
        //       full creator set), OR
        //   (c) whenever the underlying creators PROP itself changes (a
        //       fresh server render landed) — tracked by stashing the
        //       last-seen length on the ref.
        // Filter-driven changes (tag toggle, distance source, radius
        // slider drag) leave the viewport alone — the visible circle +
        // crosshair are enough feedback. This stops the
        // pan/zoom/tile-refetch storm that previously left the tile
        // pane apparently black until the user manually nudged the map.
        const shouldFit =
          !hasInitiallyFitRef.current || requestRefitRef.current
        if (shouldFit) {
          const bounds = L.latLngBounds(
            filteredCreators.map((c) => [c.map_lat, c.map_lng] as [number, number])
          )
          mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
          hasInitiallyFitRef.current = true
          requestRefitRef.current = false
        }
      }

      // Defensive invalidateSize — paired with the window-resize listener
      // in the init effect. Triggers a Leaflet re-measure on every marker
      // rebuild, which is cheap and clears any stale tile artifacts left
      // behind by a layout shift (e.g. the filter panel growing/shrinking).
      try {
        mapInstanceRef.current.invalidateSize({ animate: false })
      } catch {
        /* swallow — map may have been torn down between async ticks */
      }
    })()

    return () => {
      cancelled = true
    }
    // v0.11.57 — `dir` and `popupLabels` added to deps. Both are stable
    // per locale (dir is derived from locale; popupLabels is memoised on
    // `t` which is `useCallback` per locale), so the marker rebuild runs
    // once per locale change rather than on every render.
    // v0.11.75 — `locale` itself added to deps for the popup-href
    // computation. Same stability shape as the others — locale doesn't
    // change mid-render. The rebuild on locale change is intentional:
    // the popup's three internal hrefs (`/pro/<u>` / `/inbox?to=…` /
    // `/?auth=login…`) flip to the locale-prefixed form so a user who
    // switched language while looking at the map sees correctly-routed
    // popup links the next time they open one.
  }, [mapReady, filteredCreators, isAuthenticated, currentUserId, dir, popupLabels, locale])

  // ─── Distance overlay: radius circle + reference marker (0.11.40) ─────
  // Keeps the visual representation of the distance filter in sync with
  // `distance`. We add/remove a single L.circle (the radius) and a single
  // L.marker (a crosshair at the center) so the user can SEE which area
  // is being filtered. The overlays are stored in refs so we can remove
  // them between renders without rebuilding the whole map.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return
    const map = mapInstanceRef.current

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
      if (cancelled) return

      // Remove previous overlays first — simpler than diffing.
      if (distanceCircleRef.current) {
        map.removeLayer(distanceCircleRef.current)
        distanceCircleRef.current = null
      }
      if (distanceCenterMarkerRef.current) {
        map.removeLayer(distanceCenterMarkerRef.current)
        distanceCenterMarkerRef.current = null
      }

      if (distance.source === 'none' || !distance.center) return
      const { lat, lng } = distance.center
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

      // Circle color hint: cyan for the user's own location, violet for
      // a manually picked point. Matches the buttons in MapFilters so the
      // two halves of the UI read as a single control.
      const isProfile = distance.source === 'profile'
      const stroke = isProfile ? '#00E5FF' : '#A855F7'
      const fill = isProfile ? '#00E5FF' : '#A855F7'

      const circle = L.circle([lat, lng], {
        radius: distance.radiusKm * 1000, // Leaflet expects metres
        color: stroke,
        weight: 2,
        opacity: 0.85,
        dashArray: '6 6',
        fillColor: fill,
        fillOpacity: 0.08,
        // Clicks should pass through to the map (so the user can keep
        // clicking to re-pick / drop their pin even when the cursor is
        // over the circle). Leaflet's interactive: false achieves this.
        interactive: false,
      }).addTo(map)
      distanceCircleRef.current = circle

      const refIcon = L.divIcon({
        html: `
          <div style="
            position:relative;width:32px;height:32px;
            display:flex;align-items:center;justify-content:center;
          ">
            <div style="
              position:absolute;inset:0;border-radius:50%;
              background:${isProfile ? 'rgba(0,229,255,0.16)' : 'rgba(168,85,247,0.18)'};
              border:2px solid ${stroke};
              box-shadow:0 0 12px ${isProfile ? 'rgba(0,229,255,0.55)' : 'rgba(168,85,247,0.55)'};
              box-sizing:border-box;
            "></div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"
              stroke-linejoin="round" style="position:relative;z-index:1">
              <circle cx="12" cy="12" r="10"/>
              <line x1="22" y1="12" x2="18" y2="12"/>
              <line x1="6" y1="12" x2="2" y2="12"/>
              <line x1="12" y1="6" x2="12" y2="2"/>
              <line x1="12" y1="22" x2="12" y2="18"/>
            </svg>
          </div>`,
        className: 'creator-distance-center',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      })
      const refMarker = L.marker([lat, lng], {
        icon: refIcon,
        // Make sure the reference marker sits above creator markers but
        // doesn't intercept clicks (so re-picking and pin-dropping still
        // work right where the marker is).
        interactive: false,
        keyboard: false,
        zIndexOffset: 1500,
      }).addTo(map)
      distanceCenterMarkerRef.current = refMarker

      // 0.11.42 — re-measure the map after adding overlays. Without this,
      // when the filter panel grew (opening the distance section) the
      // tile pane's cached dimensions could lag behind the actual
      // container size, leaving an unloaded tile band on one edge that
      // visually read as "black".
      try {
        map.invalidateSize({ animate: false })
      } catch {
        /* swallow */
      }
    })()

    return () => {
      cancelled = true
    }
  }, [mapReady, distance])

  const focusCreator = useCallback((creator: MapCreator) => {
    const map = mapInstanceRef.current
    const cluster = clusterGroupRef.current
    if (!map) return
    setSelectedCreatorId(creator.id)

    // Single-creator focus zoom. The previous value (13) was a "town overview"
    // level — the marker ended up as a tiny dot lost in the city, with no
    // street context. Leaflet/OSM POI conventions put single-point focus at
    // zoom 15–17; we use 16: enough to see the marker's street block clearly
    // while keeping a sliver of neighborhood context. We never zoom OUT — if
    // the user already drilled in further (e.g. 17–18), respect that.
    const FOCUS_ZOOM = 16
    const targetZoom = Math.max(map.getZoom() || 0, FOCUS_ZOOM)

    const marker = markersByIdRef.current[creator.id]
    if (!marker) {
      map.flyTo([creator.map_lat, creator.map_lng], targetZoom, { duration: 0.8 })
      return
    }
    // The self-marker lives outside the cluster, so `zoomToShowLayer` can't
    // resolve it — fly to it directly instead. `hasLayer` tells the two apart.
    const inCluster = cluster && typeof cluster.hasLayer === 'function' && cluster.hasLayer(marker)
    if (inCluster && typeof cluster.zoomToShowLayer === 'function') {
      // markercluster: open the cluster first (it picks its own zoom — usually
      // just deep enough to spiderfy), THEN ensure we're at street-level focus.
      // Without the second step, dense areas (Tel Aviv) would stop at zoom
      // ~14, which is still too far out for "I clicked one specific creator."
      cluster.zoomToShowLayer(marker, () => {
        if ((map.getZoom() || 0) < FOCUS_ZOOM) {
          map.flyTo([creator.map_lat, creator.map_lng], FOCUS_ZOOM, { duration: 0.5 })
          setTimeout(() => marker.openPopup(), 550)
        } else {
          setTimeout(() => marker.openPopup(), 100)
        }
      })
    } else {
      map.flyTo([creator.map_lat, creator.map_lng], targetZoom, { duration: 0.8 })
      setTimeout(() => marker.openPopup(), 850)
    }
  }, [])

  const handleLocationSelect = useCallback(
    (lat: number, lng: number, bounds?: [number, number, number, number]) => {
      const map = mapInstanceRef.current
      if (!map) return
      ;(async () => {
        const Lmod = await import('leaflet')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
        if (bounds) {
          const leafletBounds = L.latLngBounds([bounds[0], bounds[2]], [bounds[1], bounds[3]])
          map.fitBounds(leafletBounds, { padding: [50, 50] })
        } else {
          // No bbox returned — neighborhood-level fallback. Was 13 (town
          // overview); 14 places the user inside the area they searched for
          // without being so wide they lose the point they just picked.
          map.setView([lat, lng], 14)
        }
      })()
    },
    []
  )

  const handleClearFilters = () => {
    setSelectedExpertise([])
    setSelectedLookingFor([])
    // 0.11.40 — "clear all filters" also resets the distance filter, so the
    // user gets a single button that turns off every active narrowing.
    setDistance({ source: 'none', center: null, radiusKm: DISTANCE_RADIUS_DEFAULT_KM })
    setIsPickingDistanceCenter(false)
    // 0.11.42 — request a one-shot re-fit on the next markers-effect run.
    // The viewport gets reframed to the full creator set in the same tick
    // the markers rebuild, so there's no flicker between filter-clear and
    // the new framed view.
  requestRefitRef.current = true
  }

  // 0.11.42 — When the underlying `creators` prop changes (a fresh server
  // render landed — e.g. the user came back to /map after adding their own
  // pin), allow exactly ONE re-fit on the next markers rebuild. This is
  // distinct from filter-driven changes (which keep the viewport stable):
  // the upstream dataset itself genuinely changed, so the previous frame
  // may no longer be representative.
  useEffect(() => {
    requestRefitRef.current = true
  }, [creators])

  // ─── Distance handlers passed down to <MapFilters /> ─────────────────
  // Wrapped in useCallback so MapFilters' button-click identity stays
  // stable across re-renders (cheap correctness; not strictly required).
  const handleDistanceSourceChange = useCallback(
    (source: DistanceCenterSource) => {
      setIsPickingDistanceCenter(false) // any source change cancels pick mode
      if (source === 'none') {
        setDistance((prev) => ({ ...prev, source: 'none', center: null }))
        return
      }
      if (source === 'profile') {
        if (!currentUserMapLocation) {
          // Guard — the button should already be disabled in this case,
          // but defend against stale prop state anyway.
          return
        }
        setDistance((prev) => ({
          ...prev,
          source: 'profile',
          center: {
            lat: currentUserMapLocation.lat,
            lng: currentUserMapLocation.lng,
          },
        }))
        return
      }
      // 'picked' — clear any previous center; the map click will set it.
      setDistance((prev) => ({ ...prev, source: 'picked', center: null }))
    },
    [currentUserMapLocation],
  )

  const handleDistanceRadiusChange = useCallback((km: number) => {
    setDistance((prev) => ({ ...prev, radiusKm: km }))
  }, [])

  const handleStartPickingCenter = useCallback(() => {
    setIsPickingDistanceCenter(true)
  }, [])

  const handleLocationSaved = () => window.location.reload()

  async function removeFromMap() {
    if (!currentUserId) return
    if (!confirm(t('map.confirm_remove_self'))) return
    setRemoving(true)
    const supabase = createClient()
    // v0.11.74 — atomic two-table update via RPC. The previous
    // direct UPDATE on `profiles` is no longer possible because
    // map_lat/map_lng/map_location_label moved to `profile_private`.
    // The RPC sets show_on_map=false AND clears the coords in one
    // PL/pgSQL function so the two tables can never diverge.
    await supabase.rpc('update_my_map_location', {
      p_show_on_map: false,
      p_map_lat: null,
      p_map_lng: null,
      p_map_location_label: null,
    } as never)
    window.location.reload()
  }

  const usedCategories = useMemo(() => {
    const set = new Set<MarkerCategory>()
    filteredCreators.forEach((c) => set.add(categoryOf(c.expertise_tags || [])))
    return Array.from(set)
  }, [filteredCreators])

  // Tiny preview matching a category's marker shape — used in the legend.
  const renderLegendShape = (cat: MarkerCategory) => {
    const clipStyle = CATEGORY_CLIP[cat] ? { clipPath: CATEGORY_CLIP[cat] } : {}
    return (
      <span
        className="inline-block w-3 h-3"
        style={{
          background: CATEGORY_GRADIENT[cat],
          borderRadius: CATEGORY_RADIUS[cat],
          ...clipStyle,
          border: '1px solid rgba(255,255,255,0.45)',
          boxSizing: 'border-box',
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      {/*
        Polite live-region for SR users (v0.11.60). Map filtering is
        client-side: `filteredCreators` is recomputed by useMemo
        whenever expertise / looking-for / distance state changes.
        We announce the new visible-count after a debounce so a
        single radius-slider drag (which emits many intermediate
        values) collapses into one announcement. The announcer is
        silent on first mount — see ResultsAnnouncer.tsx for details.
      */}
      <ResultsAnnouncer
        count={filteredCreators.length}
        messageKey="a11y.results.map_creators_count"
        zeroMessageKey="a11y.results.map_creators_count_zero"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map column */}
        <div className="lg:col-span-2 relative">
          <div
            ref={mapRef}
            // Cursor state (0.11.40): crosshair while ANY clickable mode
            // is active — that's either "drop my pin" (auth user) OR the
            // distance "pick reference point" mode (any user).
            className={`w-full rounded-2xl overflow-hidden ${
              isPickingDistanceCenter || canPlace ? '[&_.leaflet-grab]:cursor-crosshair' : ''
            }`}
            style={{ height: '70vh', minHeight: 460 }}
          />

          {/*
            Cursor hint — text depends on the active click mode (0.11.40):
              • pick-distance-center mode: "click to place reference point"
              • else, authenticated user: "click to drop your pin"
              • guest with no active mode: no hint (a click does nothing)
          */}
          {hoverPoint && (isPickingDistanceCenter || canPlace) && (
            <div
              className={`pointer-events-none absolute z-[1100] glass rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 whitespace-nowrap ${
                isPickingDistanceCenter ? 'text-violet-200' : 'text-cyan-200'
              }`}
              style={{
                left: hoverPoint.x,
                top: hoverPoint.y,
                transform: 'translate(-110%, -130%)',
              }}
            >
              {isPickingDistanceCenter ? (
                <>
                  <Crosshair className="w-3.5 h-3.5" />
                  {t('map.pickref_hover_tip')}
                </>
              ) : (
                <>
                  <MousePointerClick className="w-3.5 h-3.5" />
                  {t('map.placeself_hover_tip')}
                </>
              )}
            </div>
          )}

          {/* Persistent pick-mode banner — surfaces the active state even
              when the cursor is OFF the map (e.g. while the user moves to
              the filter panel). Placed at bottom-center to avoid the four
              overlay corners (search top-right, filter+zoom top-left,
              legend bottom-left, self-controls bottom-right). */}
          {isPickingDistanceCenter && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[1050] glass-lg rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] text-violet-200 shadow-lg pointer-events-auto whitespace-nowrap">
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t('map.pickref_banner')}</span>
              <button
                onClick={() => setIsPickingDistanceCenter(false)}
                className="rounded-md px-2 py-0.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={t('map.pickref_cancel_aria')}
              >
                {t('map.pickref_cancel_btn')}
              </button>
            </div>
          )}

          <MapFilters
            availableExpertiseTags={allExpertiseTags}
            availableLookingForTags={allLookingForTags}
            selectedExpertise={selectedExpertise}
            selectedLookingFor={selectedLookingFor}
            onExpertiseChange={setSelectedExpertise}
            onLookingForChange={setSelectedLookingFor}
            onClearFilters={handleClearFilters}
            filteredCount={filteredCreators.length}
            totalCount={creators.length}
            currentUserMapLocation={currentUserMapLocation ?? null}
            distance={distance}
            onDistanceSourceChange={handleDistanceSourceChange}
            onDistanceRadiusChange={handleDistanceRadiusChange}
            onStartPickingCenter={handleStartPickingCenter}
            isPickingCenter={isPickingDistanceCenter}
          />

          <MapSearch onLocationSelect={handleLocationSelect} />

          {/*
            Right-side overlay stack (bottom-anchored, 0.11.41):
              - Legend (always shown when relevant)
              - Self-controls (auth user) OR register prompt (guest)

            Layout history: legend used to live at `bottom-4 left-4` while
            self-controls sat at `bottom-4 right-4`. The filter pill (top-left)
            and its expandable panel cover the whole left column when open
            — on shorter viewports the panel's `max-h-[70vh]` reached down
            far enough to overlap the bottom-left legend, partially hiding
            it. Moving the legend to the right-side stack eliminates that
            overlap entirely: the filter panel lives in the left column,
            the search lives in the top-right, and the legend + self
            controls share the bottom-right column. The two right-side
            stacks (search at top, this one at bottom) never overlap because
            the map is at least 460px tall.
          */}
          <div
            className="absolute bottom-4 right-4 z-[1000] flex flex-col items-end gap-2"
            style={{ maxWidth: 'min(60%, 320px)' }}
          >
            {/* Legend */}
            {(usedCategories.length > 0 || isOnMap) && (
              <div
                className="glass rounded-xl px-3 py-2 flex flex-wrap gap-x-3 gap-y-1 justify-end"
                aria-label={t('map.legend_aria')}
                role="region"
              >
                {isOnMap && (
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                    <span
                      className="inline-block w-3 h-3 rounded-full"
                      style={{
                        background: 'linear-gradient(135deg, #00E5FF, #A855F7)',
                        border: '2px solid #fff',
                        boxShadow: '0 0 6px rgba(0,229,255,0.8)',
                        boxSizing: 'border-box',
                      }}
                    />
                    {t('map.legend_my_location')}
                  </span>
                )}
                {usedCategories.map((cat) => (
                  <span
                    key={cat}
                    className="flex items-center gap-1.5 text-[11px] text-white/70"
                  >
                    {renderLegendShape(cat)}
                    {t(CATEGORY_LABEL_KEY[cat])}
                  </span>
                ))}
              </div>
            )}

            {/* Self controls / register prompt */}
            {canPlace ? (
              <>
                <div className="glass rounded-xl px-3 py-2 text-xs text-white/65 flex items-center gap-1.5">
                  <MousePointerClick className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  {isOnMap
                    ? t('map.update_pin_tooltip')
                    : t('map.add_pin_tooltip')}
                </div>
                {/*
                  v0.11.53: keyboard-accessible alternative to "click the
                  map" — opens SetLocationModal in KEYBOARD MODE (no
                  pre-supplied coordinates), where the user can pick a
                  location via address search, GPS, or manual lat/lng.
                  Mouse users can keep using the click flow; this button
                  exists so the same task is reachable without a pointing
                  device. WCAG 2.5.7 (Dragging Movements) compliance.
                */}
                <button
                  type="button"
                  onClick={() => {
                    setPendingLocation({ lat: NaN, lng: NaN })
                    setIsSetLocationModalOpen(true)
                  }}
                  className="glass rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20 flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {isOnMap ? t('map.update_pin_keyboard_btn') : t('map.add_pin_keyboard_btn')}
                </button>
                {isOnMap && (
                  <button
                    onClick={removeFromMap}
                    disabled={removing}
                    className="glass rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 transition-colors border border-red-500/20 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {removing ? t('map.removing_self') : t('map.remove_self_btn')}
                  </button>
                )}
              </>
            ) : (
              <a
                href="/?auth=register&reason=map"
                className="glass rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20"
                title={t('map.guest_join_tooltip')}
              >
                {t('map.guest_join_btn')}
              </a>
            )}
          </div>
        </div>

        {/* Creator list column */}
        <div className="lg:col-span-1">
          <div
            className="glass rounded-2xl p-3 flex flex-col"
            style={{ height: '70vh', minHeight: 460 }}
          >
            <div className="flex items-center justify-between px-1 pb-3 mb-1 border-b border-white/5">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <User className="w-4 h-4 text-cyan-400" />
                {(filteredCreators.length === 1 ? t('map.list_count_one') : t('map.list_count_many')).replace('{n}', String(filteredCreators.length))}
              </h2>
              {(selectedExpertise.length > 0 || selectedLookingFor.length > 0) && (
                <button
                  onClick={handleClearFilters}
                  className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  {t('map.list_clear_filters')}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {filteredCreators.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-3">
                  <Search className="w-8 h-8 text-white/55" />
                  <p className="text-sm text-white/50">
                    {creators.length === 0
                      ? t('map.list_empty_no_creators')
                      : t('map.list_empty_no_match')}
                  </p>
                </div>
              ) : (
                filteredCreators.map((creator) => {
                  const cat = categoryOf(creator.expertise_tags || [])
                  const isSelected = selectedCreatorId === creator.id
                  // Is the creator already in at least one of my teams?
                  // Drives the look of the +לצוות button (cyan-filled
                  // when already saved vs ghost when not).
                  const inAnyTeam = !!teamHandlers?.teams.some((t) =>
                    t.members.some((m) => m.creator_id === creator.id),
                  )
                  // Listing yourself doesn't make sense for "add to team".
                  const isSelf = !!currentUserId && creator.id === currentUserId
                  return (
                    <div
                      key={creator.id}
                      className={`rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-cyan-400/10 border-cyan-400/40'
                          : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => focusCreator(creator)}
                        className="w-full text-start p-3 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 rounded-xl"
                        aria-label={t('map.list_focus_aria').replace('{name}', creator.display_name || creator.username)}
                      >
                        <div className="flex items-center gap-3">
                          {creator.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={creator.avatar_url}
                              alt=""
                              className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                            />
                          ) : (
                            <span
                              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                              style={{ background: CATEGORY_GRADIENT[cat] }}
                            >
                              {(creator.display_name || creator.username)?.[0]?.toUpperCase() || '?'}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-white truncate">
                              {creator.display_name || creator.username}
                            </p>
                            {(creator.city || creator.map_location_label) && (
                              <p className="text-xs text-white/60 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 flex-shrink-0" />
                                {creator.city || creator.map_location_label}
                              </p>
                            )}
                          </div>
                        </div>

                        {creator.expertise_tags && creator.expertise_tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {creator.expertise_tags.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/10 text-cyan-300"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {creator.looking_for_tags && creator.looking_for_tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {creator.looking_for_tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] px-2 py-0.5 rounded-full bg-violet-400/10 text-violet-300"
                              >
                                {t('map.list_looking_for')} {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>

                      {/*
                        Row footer — "+ לצוות" button. Rendered as a
                        SEPARATE button outside the main focus button
                        (HTML doesn't allow nested buttons). For guests
                        we render a small inline GuestPrompt-style link
                        explaining why the action is blocked + how to
                        unblock — never a silent disable (project rule).
                        For the user's OWN row we hide the button (you
                        can't add yourself to your own team).
                      */}
                      {!isSelf && (
                        <div className="px-3 pb-3 -mt-1 flex items-center justify-end">
                          {teamHandlers ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                                setTeamMenuFor({ creator, anchorRect: rect })
                              }}
                              className={`inline-flex items-center gap-1.5 text-[11px] rounded-lg px-2.5 py-1 border transition-colors ${
                                inAnyTeam
                                  ? 'bg-cyan-400/15 border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/25'
                                  : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.08] hover:text-white hover:border-white/20'
                              }`}
                              title={
                                inAnyTeam
                                  ? t('map.team_in_team_title').replace('{name}', creator.display_name || creator.username)
                                  : t('map.team_add_title').replace('{name}', creator.display_name || creator.username)
                              }
                              aria-label={
                                inAnyTeam
                                  ? t('map.team_manage_aria').replace('{name}', creator.display_name || creator.username)
                                  : t('map.team_add_aria').replace('{name}', creator.display_name || creator.username)
                              }
                              aria-haspopup="menu"
                              aria-expanded={teamMenuFor?.creator.id === creator.id}
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>{inAnyTeam ? t('map.team_in_team_btn') : t('map.team_add_btn')}</span>
                            </button>
                          ) : !isAuthenticated ? (
                            <a
                              href="/?auth=login&reason=team"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 text-[11px] text-white/65 hover:text-cyan-300 transition-colors"
                              title={t('map.team_guest_title')}
                              aria-label={t('map.team_guest_aria').replace('{name}', creator.display_name || creator.username)}
                            >
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              <span>{t('map.team_guest_btn')}</span>
                            </a>
                          ) : null}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* How-to instructions */}
      <div className="glass rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-cyan-400" />
          {t('map.help_title')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-medium">
              <MousePointerClick className="w-4 h-4" />
              {t('map.help_section_join')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {canPlace
                ? t('map.help_join_authed')
                : t('map.help_join_guest')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-violet-300 font-medium">
              <Trash2 className="w-4 h-4" />
              {t('map.help_section_modify')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_modify_body')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-lime-300 font-medium">
              <MessageCircle className="w-4 h-4" />
              {t('map.help_section_find')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_find_body')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-medium">
              <Crosshair className="w-4 h-4" />
              {t('map.help_section_distance')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_distance_body')}
            </p>
          </div>
        </div>
      </div>

      {/* Set Location Modal */}
      {pendingLocation && (
        <SetLocationModal
          isOpen={isSetLocationModalOpen}
          onClose={() => {
            setIsSetLocationModalOpen(false)
            setPendingLocation(null)
          }}
          lat={pendingLocation.lat}
          lng={pendingLocation.lng}
          userId={currentUserId!}
          onSuccess={handleLocationSaved}
        />
      )}

      {/*
        Add-to-team menu (0.11.41) — rendered at the page level (not
        nested inside the list row) so it can use position:fixed
        coordinates without being clipped by the right-column's
        overflow-y-auto scroller. The menu accepts the anchor's
        bounding rect and positions itself relative to the viewport.
      */}
      {teamMenuFor && teamHandlers && (
        <AddToTeamMenu
          creatorId={teamMenuFor.creator.id}
          creatorName={teamMenuFor.creator.display_name || teamMenuFor.creator.username}
          teams={teamHandlers.teams}
          anchorRect={teamMenuFor.anchorRect}
          onClose={handleCloseTeamMenu}
          onAddToTeam={handleAddToTeam}
          onRemoveFromTeam={handleRemoveFromTeam}
          onCreateTeamAndAdd={handleCreateTeamAndAdd}
        />
      )}
    </div>
  )
}
