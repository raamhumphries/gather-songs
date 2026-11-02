/**
 * src/lib/tsa.ts  (v0.11.130 — the rights record, R-2: free RFC 3161 timestamps)
 *
 * Just enough DER to ask a Time-Stamp Authority (RFC 3161) to stamp a
 * SHA-256 digest, and to read its answer — no dependencies, so it runs the
 * same in the Cloudflare Worker and in tests.
 *
 * What gets stamped is a rights_log row's `row_hash`, which is already the
 * SHA-256 of the row (src/lib/rightsHash.ts): the TSA signs "this digest
 * existed at this time", and because every row includes the one before it,
 * a stamp on a row also covers every earlier row. Only the digest leaves
 * the site — no names, no text (decision: docs/design/rights-record.md §6).
 *
 * Anyone can check a token without the site:
 *   openssl ts -verify -digest <row_hash> -in token.tsr -CAfile <TSA CA>
 */

// ── DER writing ────────────────────────────────────────────────────
function len(n: number): number[] {
  if (n < 0x80) return [n]
  const out: number[] = []
  for (let v = n; v > 0; v >>= 8) out.unshift(v & 0xff)
  return [0x80 | out.length, ...out]
}
const tlv = (tag: number, body: number[]) => [tag, ...len(body.length), ...body]
const seq = (...parts: number[][]) => tlv(0x30, parts.flat())

/** id-sha256 (2.16.840.1.101.3.4.2.1) with NULL parameters. */
const SHA256_ALG = seq(tlv(0x06, [0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01]), [0x05, 0x00])

export function hexToBytes(hex: string): Uint8Array {
  if (!/^([0-9a-f]{2})+$/i.test(hex)) throw new Error('not hex')
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)))
}
export function bytesToHex(b: Uint8Array): string {
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** A positive DER INTEGER from bytes (a leading 0x00 when the top bit is set). */
function int(bytes: number[]): number[] {
  let b = bytes
  while (b.length > 1 && b[0] === 0 && b[1] < 0x80) b = b.slice(1)
  return tlv(0x02, b[0] >= 0x80 ? [0, ...b] : b)
}

/**
 * TimeStampReq for a SHA-256 digest: version 1, the digest, a random nonce,
 * certReq TRUE (the token carries the TSA's certificate, so it can be
 * checked later with only the TSA's root).
 */
export function buildTimeStampReq(digestHex: string, nonce: Uint8Array): Uint8Array {
  const digest = hexToBytes(digestHex)
  if (digest.length !== 32) throw new Error('a SHA-256 digest is 32 bytes')
  return Uint8Array.from(seq(
    int([1]),
    seq(SHA256_ALG, tlv(0x04, [...digest])),
    int([...nonce]),
    [0x01, 0x01, 0xff],
  ))
}

// ── DER reading ────────────────────────────────────────────────────
interface Node {
  tag: number
  /** Whole element (tag + length + value). */
  start: number
  end: number
  /** Value only. */
  vStart: number
}

function read(b: Uint8Array, at: number): Node {
  if (at + 2 > b.length) throw new Error('truncated')
  const tag = b[at]
  let l = b[at + 1]
  let p = at + 2
  if (l & 0x80) {
    const n = l & 0x7f
    if (n === 0 || n > 4 || p + n > b.length) throw new Error('bad length')
    l = 0
    for (let i = 0; i < n; i++) l = (l << 8) | b[p + i]
    p += n
  }
  if (p + l > b.length) throw new Error('truncated')
  return { tag, start: at, end: p + l, vStart: p }
}

function children(b: Uint8Array, n: Node): Node[] {
  const out: Node[] = []
  for (let p = n.vStart; p < n.end; ) {
    const c = read(b, p)
    out.push(c)
    p = c.end
  }
  return out
}

const intValue = (b: Uint8Array, n: Node) => {
  let v = 0
  for (let i = n.vStart; i < n.end; i++) v = v * 256 + b[i]
  return v
}

export interface TimeStampAnswer {
  /** 0 granted, 1 granted with modifications, else refused. */
  status: number
  /** The TimeStampToken (a CMS ContentInfo), when granted. */
  token: Uint8Array | null
}

/** TimeStampResp → its status and the token (DER). */
export function parseTimeStampResp(resp: Uint8Array): TimeStampAnswer {
  const top = read(resp, 0)
  if (top.tag !== 0x30) throw new Error('not a TimeStampResp')
  const [statusInfo, token] = children(resp, top)
  if (!statusInfo || statusInfo.tag !== 0x30) throw new Error('no status')
  const status = intValue(resp, children(resp, statusInfo)[0])
  return { status, token: token && status <= 1 ? resp.slice(token.start, token.end) : null }
}

export interface TstInfo {
  /** The digest the TSA signed (hex). */
  digestHex: string
  /** When, by the TSA's clock. */
  genTime: Date
}

/**
 * The signed TSTInfo inside a token: ContentInfo → [0] SignedData →
 * encapContentInfo → [0] OCTET STRING → TSTInfo { version, policy,
 * messageImprint { alg, digest }, serialNumber, genTime, … }.
 */
export function readTstInfo(token: Uint8Array): TstInfo {
  const ci = children(token, read(token, 0))
  const signedData = children(token, read(token, ci[1].vStart))
  const encap = children(token, signedData[2])
  const octets = read(token, encap[1].vStart)
  const tst = children(token, read(token, octets.vStart))
  const imprint = children(token, tst[2])
  const digest = token.slice(imprint[1].vStart, imprint[1].end)
  const gt = new TextDecoder().decode(token.slice(tst[4].vStart, tst[4].end)) // YYYYMMDDHHMMSS[.fff]Z
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\.\d+)?Z$/.exec(gt)
  if (!m) throw new Error(`unexpected genTime ${gt}`)
  const genTime = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] ?? ''}Z`)
  return { digestHex: bytesToHex(digest), genTime }
}

export function toBase64(b: Uint8Array): string {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s)
}
export function fromBase64(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
}

/** The free TSAs, in order (decision: docs/design/rights-record.md §6). */
export const TSA_PROVIDERS = [
  { name: 'FreeTSA', url: 'https://freetsa.org/tsr' },
  { name: 'DigiCert', url: 'http://timestamp.digicert.com' },
] as const
