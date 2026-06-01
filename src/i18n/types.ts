/**
 * TypeScript types for the i18n system.
 *
 * Kept in a separate file so both client and server modules can import them
 * without dragging in the heavier loader (`load.ts` is server-only).
 */

import type { LocaleCode } from './config'

/**
 * A single locale's flat key→string map.
 *
 * Keys are dot-separated namespaces ("nav.discover_songs", "common.save"),
 * but we do NOT nest the object — keeping it flat means:
 *   - O(1) lookups with a single `dict[key]` access
 *   - Serialisation/deserialisation across the server→client boundary is
 *     plain JSON with no walker
 *   - The CSV maps trivially to this shape (one row = one entry)
 *
 * Missing values are stored as `undefined` (not empty string), so the
 * fallback chain in `t()` can distinguish "explicitly empty" from "not
 * translated yet". Empty strings stay empty strings — that's a legitimate
 * translator choice (e.g. for a punctuation key that one language wants
 * blank).
 */
export type LocaleDictionary = Readonly<Record<string, string>>

/**
 * The full set of dictionaries, one per supported locale.
 *
 * Indexed by locale code — `dictionaries[locale][key]` is the lookup path.
 *
 * Note: This is the shape the server sends to the client. We send ALL
 * locales, not just the active one, so that switching languages can happen
 * client-side without a fetch — the cost is a few KB of JSON, which is
 * cheap compared to a network round-trip on every language toggle, and
 * makes the LanguageSelector feel instantaneous.
 *
 * If the dictionary ever grows beyond ~50KB per locale we should revisit
 * this — at that point a per-locale lazy fetch becomes worthwhile.
 */
export type AllDictionaries = Readonly<Record<LocaleCode, LocaleDictionary>>

/**
 * Snapshot type for the parsed CSV: header row plus all data rows.
 *
 * The loader produces this once at startup and converts it to
 * `AllDictionaries`. Exported so tests / dev tooling can inspect the raw
 * parsed shape.
 */
export interface ParsedCsvSnapshot {
  /** Column names in file order. First column is always "key"; subsequent
   *  columns are locale codes. */
  headers: readonly string[]
  /** Data rows. Each row's length matches `headers.length`. */
  rows: readonly (readonly string[])[]
}
