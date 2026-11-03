import type { createClient } from '@/lib/sb/server'
import { cleanDetails, type RoleDetails } from '@/lib/roleDetails'
import { cleanServices } from '@/lib/services'
import { inChunks } from '@/lib/fetchAllRows'

/**
 * src/lib/mapDetails.ts  (v0.11.128 — the map's details / services filter, P-4b)
 *
 * The professional details and service codes of the people on the map,
 * read in their own query: the map's `public_map_creators` view doesn't
 * carry them, and before m028 (OT-15) the columns don't exist — then this
 * returns null and the map offers no details filter (it works as before).
 * Same pattern as `getOpenCallsByOwner` (src/lib/openCall.ts).
 */

type ServerClient = Awaited<ReturnType<typeof createClient>>

export interface MapRoleBits {
  role_details: RoleDetails
  services: string[]
}

export async function getMapRoleBits(supabase: ServerClient, ids: string[]): Promise<Map<string, MapRoleBits> | null> {
  const { error: missing } = await supabase.from('profiles').select('role_details, services').limit(1)
  if (missing) return null
  const out = new Map<string, MapRoleBits>()
  if (!ids.length) return out
  // SC-1 — in chunks: past ~200 people one `.in()` makes the URL too long
  // and past 1,000 rows Supabase cuts the answer. A short list → one request.
  type Row = { id: string; role_details: unknown; services: unknown }
  const data = await inChunks<Row>(ids, (chunk) => supabase
    .from('profiles')
    .select('id, role_details, services')
    .in('id', chunk) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>)
  if (!data) return null
  for (const r of data) {
    out.set(r.id, { role_details: cleanDetails(r.role_details), services: cleanServices(r.services).map((s) => s.code) })
  }
  return out
}
