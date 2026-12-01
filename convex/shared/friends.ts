import type { MutationCtx, QueryCtx } from '../_generated/server'

type AnyCtx = MutationCtx | QueryCtx

/**
 * Normalized shape of a friendship row.
 *
 * The imported Supabase data lives in the `friends` table with snake_case
 * columns (`user_id`, `friend_id`, `requested_at`, `responded_at`, `status`).
 * An earlier port wrote to a `userFriends` table with camelCase columns, but
 * that table was never populated, so every friends query returned nothing.
 * All reads and writes now go through `friends` and this normalizer.
 */
export interface FriendshipRow {
  _id: string
  userId: string
  friendId: string
  status: string
  requestedAt: number | null
  respondedAt: number | null
  requestedBy: string | null
}

/** Coerce an imported timestamp (epoch millis or ISO string) to epoch millis. */
export function toMillis(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? null : parsed
  }
  return null
}

/** Normalize a raw `friends` row into `FriendshipRow`. */
export function normalizeFriendship(row: Record<string, any>): FriendshipRow {
  return {
    _id: row._id,
    userId: row.user_id ?? row.userId ?? '',
    friendId: row.friend_id ?? row.friendId ?? '',
    status: row.status ?? 'pending',
    requestedAt: toMillis(row.requested_at ?? row.requestedAt),
    respondedAt: toMillis(row.responded_at ?? row.respondedAt),
    requestedBy: row.requested_by ?? row.requestedBy ?? null,
  }
}

/**
 * Resolve an incoming user id (Supabase UUID or Convex `_id`) to the Supabase
 * UUID used as the foreign key in `friends` rows.
 */
export async function resolveUserKey(ctx: AnyCtx, incomingId: string): Promise<string | null> {
  const bySupabaseId = await ctx.db
    .query('users')
    .filter(q => q.eq(q.field('supabaseId'), incomingId))
    .first()
  if (bySupabaseId) return (bySupabaseId.supabaseId as string) ?? bySupabaseId._id

  const byConvexId = await ctx.db
    .query('users')
    .filter(q => q.eq(q.field('_id'), incomingId))
    .first()
  if (byConvexId) return (byConvexId.supabaseId as string) ?? byConvexId._id

  return null
}

/** Load every friendship row involving `userKey`, normalized. */
export async function loadFriendshipsFor(
  ctx: AnyCtx,
  userKey: string
): Promise<FriendshipRow[]> {
  const [asUser, asFriend] = await Promise.all([
    ctx.db
      .query('friends')
      .filter(q => q.eq(q.field('user_id'), userKey))
      .take(500),
    ctx.db
      .query('friends')
      .filter(q => q.eq(q.field('friend_id'), userKey))
      .take(500),
  ])

  const seen = new Set<string>()
  const rows: FriendshipRow[] = []
  for (const raw of [...asUser, ...asFriend]) {
    if (seen.has(raw._id)) continue
    seen.add(raw._id)
    rows.push(normalizeFriendship(raw))
  }
  return rows
}

/** The other participant in a friendship row, relative to `userKey`. */
export function otherParty(row: FriendshipRow, userKey: string): string {
  return row.userId === userKey ? row.friendId : row.userId
}

/** Build a lookup of users keyed by both Supabase UUID and Convex `_id`. */
export async function loadUserMap(ctx: AnyCtx): Promise<Map<string, any>> {
  const users = await ctx.db.query('users').take(1000)
  const map = new Map<string, any>()
  for (const user of users) {
    if (user.supabaseId) map.set(user.supabaseId, user)
    map.set(user._id, user)
  }
  return map
}
