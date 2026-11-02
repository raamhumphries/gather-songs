import { NextResponse } from 'next/server'
import { createClient } from '@/lib/sb/server'
import { stampNewestRow } from '@/lib/rightsStamp'

/**
 * POST /api/rights/stamp  (v0.11.130 — the rights record, R-2)
 *
 * Asks a free Time-Stamp Authority (FreeTSA, then DigiCert) to stamp the
 * signed-in person's newest record row, and keeps the token
 * (src/lib/rightsStamp.ts). No input: it only ever stamps the caller's own
 * newest row, and only the row's hash leaves the site. A server route
 * because the TSAs don't answer browsers (no CORS).
 */
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ status: 'signin' }, { status: 401 })
  const result = await stampNewestRow(supabase as never, user.id)
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
}
