import type { createClient } from '@/lib/sb/server'
import { cleanDetails, type RoleDetails } from '@/lib/roleDetails'
import { cleanServices, type Service } from '@/lib/services'

/**
 * src/lib/roleProfile.ts  (v0.11.124, m028 / OT-15)
 *
 * The main role and the professional details of one profile, read in
 * their own query — never inside the main profile SELECT: before the
 * operator runs m028 the columns don't exist, this query errors, and the
 * page keeps its stage-1 order (`supported: false`). Same pattern as
 * `profileExtras.ts`.
 */

type ServerClient = Awaited<ReturnType<typeof createClient>>

export interface RoleProfile {
  supported: boolean
  primaryRole: string | null
  details: RoleDetails
  /** v0.11.126 — the services (same m028 column set). */
  services: Service[]
}

export async function getRoleProfile(supabase: ServerClient, id: string): Promise<RoleProfile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('primary_role, role_details, services')
    .eq('id', id)
    .maybeSingle() as unknown as { data: { primary_role: string | null; role_details: unknown; services?: unknown } | null; error: unknown }
  if (error) return { supported: false, primaryRole: null, details: {}, services: [] }
  return {
    supported: true,
    primaryRole: data?.primary_role?.trim() || null,
    details: cleanDetails(data?.role_details),
    services: cleanServices(data?.services),
  }
}
