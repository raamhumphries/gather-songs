/**
 * src/lib/imageAlt.ts  (v0.11.149 — A11Y-1, m037 / OT-28)
 *
 * A member's own description of an uploaded image, for screen readers
 * (WCAG 2.1 1.1.1). Three columns, all optional: `songs.cover_alt`,
 * `profiles.avatar_alt`, `profiles.cover_alt` (the banner).
 *
 * The rule for what a screen reader hears (plan: deferred-work → A11Y-1):
 *   - the member's description when there is one;
 *   - otherwise what each place said before m037 — the song page's cover
 *     and the profile photo keep the title / the name, the song card's
 *     cover becomes decorative (its title is written right beside it), the
 *     banner stays decorative.
 *
 * Works before m037 runs: the forms ask `imageAltSupported` / check the
 * row's keys, and never send the columns when they are not there (the
 * profile form sends ONE update — an unknown column would fail it all).
 */
import type { createClient } from '@/lib/sb/server'

type Client = Pick<Awaited<ReturnType<typeof createClient>>, 'from'>

/** The database's CHECK — keep the field's maxLength the same. */
export const IMAGE_ALT_MAX = 300

/** Trimmed, inner whitespace collapsed, cut to the limit; empty → null (store NULL, not ''). */
export function cleanImageAlt(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const v = value.replace(/\s+/g, ' ').trim().slice(0, IMAGE_ALT_MAX).trim()
  return v ? v : null
}

/** The description when there is one, otherwise the place's old text ('' = decorative). */
export function imageAltText(description: string | null | undefined, fallback: string): string {
  return cleanImageAlt(description) ?? fallback
}

/** The profile's two descriptions; nulls before m037 (its own query, like cover_url). */
export async function getProfileImageAlts(supabase: Client, profileId: string): Promise<{ avatar: string | null; cover: string | null }> {
  try {
    const { data, error } = await supabase.from('profiles').select('avatar_alt, cover_alt').eq('id', profileId).maybeSingle()
    if (error || !data) return { avatar: null, cover: null }
    const row = data as { avatar_alt?: string | null; cover_alt?: string | null }
    return { avatar: cleanImageAlt(row.avatar_alt), cover: cleanImageAlt(row.cover_alt) }
  } catch {
    return { avatar: null, cover: null }
  }
}

/** Has m037 run? (One probe: it adds all three columns in one transaction.) */
export async function imageAltSupported(supabase: Client): Promise<boolean> {
  try {
    const { error } = await supabase.from('songs').select('cover_alt').limit(1)
    return !error
  } catch {
    return false
  }
}
