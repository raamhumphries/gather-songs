/**
 * src/lib/storageRoom.ts  (v0.11.135)
 *
 * "Is there room for these files?" — asked right before a member uploads.
 * Calls `storage_room(p_bytes)` (db/m032_storage_capacity.sql, OT-19),
 * which answers only true / false and, on the way, tells the operator
 * when the site's file space passes 70% / 90% or a member was refused.
 *
 * The rule the operator asked for: a member hears nothing as long as
 * their file fits. So this NEVER blocks by mistake — no files, the
 * function missing (before m032), a network error, anything unexpected
 * → 'ok'. Only an explicit `false` from the database is 'full'.
 */

/** The smallest client surface we need — `supabase.rpc`. */
type RpcClient = {
  rpc: (fn: string, args?: never) => PromiseLike<{ data: unknown; error: unknown }>
}

export type StorageRoom = 'ok' | 'full'

/** The i18n key of the member's message when there is no room. */
export const STORAGE_FULL_KEY = 'storage.full'

/** Total bytes of the files about to be uploaded (missing files count 0). */
export function uploadBytes(...files: Array<{ size: number } | null | undefined | false>): number {
  let total = 0
  for (const f of files) if (f && Number.isFinite(f.size) && f.size > 0) total += f.size
  return total
}

export async function checkStorageRoom(client: RpcClient, bytes: number): Promise<StorageRoom> {
  if (!(bytes > 0)) return 'ok'
  try {
    const { data, error } = await client.rpc('storage_room', { p_bytes: Math.ceil(bytes) } as never)
    if (error) return 'ok'
    return data === false ? 'full' : 'ok'
  } catch {
    return 'ok'
  }
}
