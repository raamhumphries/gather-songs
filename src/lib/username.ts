// ============================================================
// src/lib/username.ts  (v0.11.143 — U-9 / OT-23)
//
// The @handle: how it is validated, how an impersonating look-alike
// is caught, and how a first suggestion is built from a display name.
//
// WHY THIS FILE EXISTS
//   Until v0.11.143 the handle was seeded from the email local-part by
//   `handle_new_user()` and could never be changed. Two problems:
//     1. PRIVACY — `dana.levi@gmail.com` became `dana_levi`, published
//        on a public profile page, in the canonical tag and in the
//        sitemap. Half an email address, indexed, chosen by nobody.
//     2. The handle is the profile's ADDRESS (`/pro/<handle>`), so it
//        could not be corrected after the fact.
//   v0.11.143 seeds a neutral placeholder instead and lets the owner
//   choose. These are the pure parts of that, so they can be unit
//   tested without a database: src/test/username.test.ts.
//
// WHERE THE REAL ENFORCEMENT LIVES
//   NOT here. A browser can be bypassed — anything in this file is a
//   courtesy to the user, exactly like `safeExternalUrl` is for links.
//   The perimeter is the database: a CHECK constraint on the column
//   plus `change_my_username()`, which re-runs every rule below
//   server-side (db/m034_username_choice.sql). Keep the two in step.
// ============================================================

/** Shortest handle. 2 to match the long-standing app rule in
 *  `src/lib/songVersions.ts` (`USERNAME_RE`), so that no existing
 *  member is renamed to satisfy a new minimum. */
export const USERNAME_MIN = 2
/** Longest handle. The column is unbounded TEXT; this is the rule. */
export const USERNAME_MAX = 30

/** The character set, lower case only. Mirrors the DB CHECK. */
const USERNAME_RE = /^[a-z0-9_.-]+$/

/** The shape `handle_new_user()` seeds and the upload flow self-heals
 *  with (`user_` + 8 hex of the uuid). "Not chosen yet". */
const PLACEHOLDER_RE = /^user_[0-9a-f]{8}$/

/**
 * Handles nobody may choose. Three groups:
 *   • authority — a handle that makes a stranger look like staff;
 *   • the brand;
 *   • route-adjacent words, in case a sibling path is ever added under
 *     `/pro/` (a static segment wins over `[username]` in the App
 *     Router, which would make that member unreachable).
 * Checked when CHOOSING only, never as a column constraint: a member
 * who already holds one of these keeps it until they pick another.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  // authority
  'admin', 'administrator', 'root', 'superuser', 'sysadmin', 'system',
  'support', 'help', 'helpdesk', 'staff', 'team', 'moderator', 'mod',
  'official', 'security', 'billing', 'legal', 'privacy', 'abuse',
  'noreply', 'no_reply', 'postmaster', 'webmaster',
  // brand
  'gather', 'gathersongs', 'gather_songs', 'gather-songs',
  // route-adjacent / structural
  'u', 'pro', 'api', 'edit', 'new', 'me', 'you', 'self', 'static',
  'assets', 'public', 'auth', 'login', 'logout', 'signin', 'signup',
  'profile', 'profiles', 'user', 'users', 'account', 'settings',
  // values that read as "no one"
  'anonymous', 'anon', 'deleted', 'unknown', 'none', 'null',
  'undefined', 'test', 'example',
])

/** Why a handle was refused. The i18n keys are `username.err_<code>`. */
export type UsernameError =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_chars'
  | 'reserved'
  | 'placeholder_shape'

/** `  @Noa_B ` → `noa_b`. What the user typed → what gets stored. */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase()
}

/** True for the auto-seeded `user_xxxxxxxx` — i.e. never chosen. */
export function isPlaceholderUsername(handle: string): boolean {
  return PLACEHOLDER_RE.test(normalizeUsername(handle))
}

/**
 * The comparison form used to refuse a look-alike of a handle someone
 * else already holds. `dana.levi`, `dana-levi`, `dana_levi`, `danalevi`
 * and `dana1evi` all reduce to `danalevi`.
 *
 * Deliberately conservative: separators are dropped and digits that
 * read as letters are mapped, but letter pairs (`rn`→`m`, `vv`→`w`)
 * are NOT — those produce false refusals on real names (bjorn, savvy)
 * and the cost of a wrong refusal is a member who cannot use their own
 * name. Uniqueness on the raw handle is still the DB's job; this is an
 * extra gate on top of it.
 */
export function usernameSkeleton(handle: string): string {
  return normalizeUsername(handle)
    .replace(/[._-]/g, '')
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
}

/** Two handles that a reader could mistake for each other. */
export function looksLikeSameUsername(a: string, b: string): boolean {
  const sa = usernameSkeleton(a)
  return sa.length > 0 && sa === usernameSkeleton(b)
}

/**
 * Everything that can be judged without the database. `null` = fine so
 * far; the DB still decides whether it is taken and whether the
 * cooldown has passed.
 */
export function checkUsername(raw: string): UsernameError | null {
  const handle = normalizeUsername(raw)
  if (!handle) return 'empty'
  if (handle.length < USERNAME_MIN) return 'too_short'
  if (handle.length > USERNAME_MAX) return 'too_long'
  if (!USERNAME_RE.test(handle)) return 'invalid_chars'
  if (RESERVED_USERNAMES.has(handle)) return 'reserved'
  // `user_` is kept for the seeded placeholders, so that "not chosen
  // yet" stays recognisable and cannot be worn by someone else.
  if (handle.startsWith('user_')) return 'placeholder_shape'
  return null
}

/** Hebrew → Latin, one letter at a time. Not a standard: just enough
 *  to turn a Hebrew display name into a typeable first SUGGESTION the
 *  member can accept or overwrite. Ambiguity is unavoidable here
 *  (ח → ch, ע → a), which is exactly why it is never applied silently. */
const HEBREW_MAP: Record<string, string> = {
  א: 'a', ב: 'b', ג: 'g', ד: 'd', ה: 'h', ו: 'v', ז: 'z', ח: 'ch',
  ט: 't', י: 'y', כ: 'k', ך: 'k', ל: 'l', מ: 'm', ם: 'm', נ: 'n',
  ן: 'n', ס: 's', ע: 'a', פ: 'p', ף: 'p', צ: 'tz', ץ: 'tz', ק: 'k',
  ר: 'r', ש: 'sh', ת: 't',
}

/**
 * A display name → a handle to OFFER in the field, or `null` when
 * nothing usable comes out. Never stored without the member saving it.
 *
 * "דנה לוי" → "dana_lvy", "Noa B." → "noa_b". Hebrew vowels are not
 * written, so the result is a rough consonant skeleton — which is why
 * the field shows it as a starting point, not as an answer.
 */
export function suggestUsername(displayName: string | null | undefined): string | null {
  if (!displayName) return null
  const latin = [...displayName.trim().toLowerCase()]
    .map((ch) => HEBREW_MAP[ch] ?? ch)
    .join('')
  const handle = latin
    .replace(/[\s]+/g, '_')
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/_{2,}/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, USERNAME_MAX)
  return checkUsername(handle) === null ? handle : null
}
