import { TSA_PROVIDERS } from '@/lib/tsa'

/**
 * src/lib/recordExport.ts  (v0.11.130 — the rights record, R-2)
 *
 * "Download the record": the viewer's own rights_log rows as one JSON
 * file, with everything needed to check them without the site — how each
 * row's hash is made, how the rows chain, and how to check a row's
 * external timestamp with openssl. Bilingual (he/en), because the file
 * may be shown to someone else.
 *
 * Honest about what it is (operator, 2026-11-02: "אל תגיד הגנה משפטית
 * אמיתית"): a record that helps show what was declared and when — not a
 * contract and not legal protection.
 */

export const RECORD_FORMAT = 'gather-songs-rights-record-v1'

/** Where to get each TSA's certificates, to check its tokens. */
export const TSA_CERTS: Record<string, { ca: string; tsa?: string }> = {
  FreeTSA: { ca: 'https://freetsa.org/files/cacert.pem', tsa: 'https://freetsa.org/files/tsa.crt' },
  DigiCert: { ca: 'https://cacerts.digicert.com/DigiCertTrustedRootG4.crt.pem' },
}

const HOW_TO = {
  he: [
    'זה עותק של התיעוד שלך באתר Gather Songs: כל שורה היא הצהרת כוונות או שינוי שלה, עם תאריך. זה לא חוזה ולא הגנה משפטית — זה עוזר להראות מה הוצהר ומתי.',
    'קוד האימות (row_hash) של כל שורה הוא SHA-256 של הטקסט שמתואר ב־hash_formula. כל שורה כוללת את הקוד של השורה שלפניה (prev_hash), כך ששינוי בשורה ישנה ישבור את כל מה שאחריה.',
    'שורה עם tsa_token קיבלה אישור זמן מגורם חיצוני (RFC 3161). כדי לבדוק: שומרים את tsa_token כקובץ בינארי (base64 --decode > row.tst), מורידים את התעודות של הגורם (tsa_certificates), ומריצים:',
    'openssl ts -verify -digest <row_hash> -token_in -in row.tst -CAfile cacert.pem -untrusted tsa.crt',
    'אישור על שורה מכסה גם את כל השורות שלפניה, כי כל שורה כוללת את הקוד של הקודמת.',
  ],
  en: [
    "This is a copy of your record on Gather Songs: each row is a declared intent or a change to it, with its date. It helps show what was declared and when — not legal protection, and not a contract.",
    "Each row's check code (row_hash) is SHA-256 of the text described in hash_formula. Every row includes the previous row's code (prev_hash), so changing an old row breaks every row after it.",
    'A row with a tsa_token was stamped by an outside authority (RFC 3161). To check it: save tsa_token as a binary file (base64 --decode > row.tst), download the authority\'s certificates (tsa_certificates), and run:',
    'openssl ts -verify -digest <row_hash> -token_in -in row.tst -CAfile cacert.pem -untrusted tsa.crt',
    'A stamp on a row also covers every row before it, because each row includes the previous one.',
  ],
}

const HASH_FORMULA = {
  text: '"gs-rights-v1" | prev_hash | created_at | kind | actor_id | profile_id | song_id | song_title | from_type | to_type | source | reason | note',
  field: '"<length>:<value>" — length in characters (code points); "-" for a missing value; fields joined with "|"',
  time: 'created_at as UTC with six fraction digits, e.g. 2026-11-02T08:56:58.326556Z',
  digest: 'row_hash = hex(SHA-256(UTF-8 text))',
}

export type RecordScope = { profileId: string } | { songId: string }

export function buildRecordFile(rows: Record<string, unknown>[], scope: RecordScope, now = new Date()) {
  return {
    format: RECORD_FORMAT,
    exported_at: now.toISOString(),
    scope: 'songId' in scope ? { song_id: scope.songId } : { profile_id: scope.profileId },
    how_to_verify: HOW_TO,
    hash_formula: HASH_FORMULA,
    tsa_certificates: Object.fromEntries(TSA_PROVIDERS.map((p) => [p.name, { url: p.url, ...TSA_CERTS[p.name] }])),
    rows,
  }
}

/** A file name like gather-songs-record-2026-11-02.json (or …-song-<id8>-…). */
export function recordFileName(scope: RecordScope, now = new Date()): string {
  const day = now.toISOString().slice(0, 10)
  return 'songId' in scope
    ? `gather-songs-record-song-${scope.songId.slice(0, 8)}-${day}.json`
    : `gather-songs-record-${day}.json`
}
