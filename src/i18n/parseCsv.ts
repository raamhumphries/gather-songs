/**
 * Minimal RFC 4180-compliant CSV parser.
 *
 * The translation CSV is small (a few hundred rows at most over the project's
 * lifetime), so we don't reach for a dependency like `papaparse`. This parser
 * handles the cases we actually need:
 *   1. Bare fields                  → key,value
 *   2. Quoted fields                → "key","value with, comma"
 *   3. Quoted fields with newlines  → "key","line1\nline2"
 *   4. Escaped quotes inside quoted → "key","value with ""quotes"" inside"
 *   5. CRLF or LF line endings
 *   6. Optional UTF-8 BOM at the very start of the file
 *
 * It deliberately does NOT support:
 *   - Custom delimiters (always comma)
 *   - Custom quote chars  (always double-quote)
 *   - Comments / blank lines (treated as data — keep your CSV clean)
 *
 * Output: array of string[] rows. The header row is row[0]; subsequent rows
 * are data. The caller is responsible for mapping columns by header name.
 *
 * Why this lives in its own file:
 *  - Pure function, zero dependencies, trivially unit-testable.
 *  - Server- and client-safe (it reads no globals, no fs, no env).
 *  - Easy to swap for a dep later (e.g. papaparse) without touching callers.
 */

export function parseCsv(input: string): string[][] {
  // Strip a leading UTF-8 BOM if present — common when CSV is exported from
  // Excel / Google Sheets — otherwise the first key would silently become
  // "\uFEFFkey" and every t() lookup of that key would miss.
  if (input.charCodeAt(0) === 0xfeff) {
    input = input.slice(1)
  }

  const rows: string[][] = []
  let current: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  // We iterate character-by-character. This is the only correct way to
  // handle quoted fields that contain commas, newlines, and escaped quotes,
  // because none of those characters are unambiguous as delimiters until
  // you know whether you're inside a quoted field.
  while (i < input.length) {
    const ch = input[i]

    if (inQuotes) {
      if (ch === '"') {
        // A double-quote inside a quoted field is either:
        //   (a) an escaped quote ""  → emit ONE " and stay in quotes, OR
        //   (b) the closing quote   → leave quoted mode.
        if (input[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      // Anything else inside quotes is literal — commas, newlines, etc.
      field += ch
      i++
      continue
    }

    // Unquoted mode
    if (ch === '"') {
      // Opening quote. RFC 4180 says quoted fields must be quoted at the
      // very start of the field; we're lenient and just enter quoted mode
      // even mid-field. Bad CSV is the caller's fault, not ours.
      inQuotes = true
      i++
      continue
    }

    if (ch === ',') {
      current.push(field)
      field = ''
      i++
      continue
    }

    if (ch === '\r') {
      // CRLF or lone CR — both end the row.
      current.push(field)
      rows.push(current)
      current = []
      field = ''
      i++
      // Swallow the LF half of a CRLF pair so we don't emit an empty row.
      if (input[i] === '\n') i++
      continue
    }

    if (ch === '\n') {
      current.push(field)
      rows.push(current)
      current = []
      field = ''
      i++
      continue
    }

    field += ch
    i++
  }

  // Tail: if the file didn't end with a newline, flush the last field/row.
  // The boolean below is `true` even for a single empty trailing field,
  // which is the right behaviour — an `a,b,\n` row has 3 fields, the last
  // one empty.
  if (field.length > 0 || current.length > 0) {
    current.push(field)
    rows.push(current)
  }

  return rows
}
