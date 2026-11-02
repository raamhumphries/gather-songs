import { roleKind, type RoleKind } from '@/lib/profileRoles'
import { DETAIL_FIELDS, FIELDS_BY_KIND, type DetailField, type RoleDetails } from '@/lib/roleDetails'
import { SERVICES_BY_KIND } from '@/lib/services'

/**
 * src/lib/detailFilters.ts  (v0.11.127 — role-based profiles, stage 3 / P-4)
 *
 * Partner search by the professional details and the services (m028) —
 * the design's examples: "זמרות אלט שמקליטות מרחוק", "מפיקים עם אולפן
 * בצפון", "מעצבי קאברים עם זמן עבודה של שבוע".
 *
 * The filters open once a role is chosen (`expertise`): that role's
 * detail fields and services, the same visible choices as in the editor.
 * In the URL: `d_<field>=<code>` (a switch: `d_<field>=1`) and
 * `svc=<code>`. Unknown fields, codes or fields of another role are
 * ignored, so a hand-edited URL can't build a strange query.
 *
 * The database side is JSON containment (`@>`), which the GIN index of
 * m028 serves for `role_details`. Pure — no I/O.
 */

export interface DetailFilters {
  kind: RoleKind | null
  details: Partial<Record<DetailField, string | true>>
  service: string | null
}

export const DETAIL_PARAM = 'd_'
export const SERVICE_PARAM = 'svc'

/** Every URL key the details / services filters use (cleared with the role). */
export function detailParamKeys(params: URLSearchParams | Record<string, string>): string[] {
  const keys = params instanceof URLSearchParams ? [...params.keys()] : Object.keys(params)
  return keys.filter((k) => k === SERVICE_PARAM || k.startsWith(DETAIL_PARAM))
}

export function parseDetailFilters(params: Record<string, string | undefined>): DetailFilters {
  const kind = params.expertise ? roleKind(params.expertise) : null
  const out: DetailFilters = { kind, details: {}, service: null }
  if (!kind) return out
  for (const field of FIELDS_BY_KIND[kind]) {
    const raw = params[`${DETAIL_PARAM}${field}`]
    if (!raw) continue
    const def = DETAIL_FIELDS[field]
    if (def.type === 'switch') {
      if (raw === '1') out.details[field] = true
    } else if ((def.options as readonly string[]).includes(raw)) {
      out.details[field] = raw
    }
  }
  const svc = params[SERVICE_PARAM]
  if (svc && SERVICES_BY_KIND[kind].includes(svc)) out.service = svc
  return out
}

export function activeDetailCount(f: DetailFilters): number {
  return Object.keys(f.details).length + (f.service ? 1 : 0)
}

/**
 * What the profiles must contain: `role_details @> …` (a "many" field is
 * matched as a list holding the code) and `services @> [{code}]`. Null
 * when there is nothing to match.
 */
export function detailContainment(f: DetailFilters): { roleDetails: Record<string, unknown> | null; services: { code: string }[] | null } {
  const entries = Object.entries(f.details) as [DetailField, string | true][]
  const roleDetails = entries.length
    ? Object.fromEntries(entries.map(([field, v]) => [field, DETAIL_FIELDS[field].type === 'many' ? [v] : v]))
    : null
  return { roleDetails, services: f.service ? [{ code: f.service }] : null }
}

/**
 * v0.11.128 (map) — does one person match, from their stored details and
 * services (both cleaned first)? A "one" field matches its code, a "many"
 * field holds it, a switch is on, and the service is listed.
 */
export function matchesDetails(roleDetails: RoleDetails | undefined, serviceCodes: string[] | undefined, f: DetailFilters): boolean {
  const details = roleDetails ?? {}
  for (const [field, want] of Object.entries(f.details) as [DetailField, string | true][]) {
    const have = details[field]
    if (want === true ? have !== true : Array.isArray(have) ? !have.includes(want) : have !== want) return false
  }
  return !f.service || (serviceCodes ?? []).includes(f.service)
}
