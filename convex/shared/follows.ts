import type { MutationCtx, QueryCtx } from '../_generated/server'

type AnyCtx = MutationCtx | QueryCtx

const ENTITY_TABLE: Record<string, string> = {
  user: 'users',
  author: 'authors',
  book: 'books',
  publisher: 'publishers',
  group: 'groups',
  custom_shelf: 'readingLists',
}

/**
 * Resolve an incoming entity id to the canonical key used by `follows` rows.
 *
 * Imported `follows` rows store Supabase UUIDs in `followerId`/`followingId`
 * (see `npx convex data follows`), while UI callers may pass either a
 * Supabase UUID or a Convex `_id` (UserContext currently exposes `_id`).
 * We look the entity up in its table by `supabaseId` first, then `_id`, and
 * return the value to use for follow matching.
 */
export async function resolveEntityKey(
  ctx: AnyCtx,
  targetType: string,
  incomingId: string
): Promise<string> {
  const table = ENTITY_TABLE[targetType]

  // Unknown target type (or no mapped table): use the raw id (legacy behavior).
  if (!table) return incomingId

  let entity: { _id: string; supabaseId?: string | null } | null = null
  try {
    // Match by supabaseId (legacy UUID callers) — requires by_supabase_id index.
    entity = (await ctx.db
      .query(table as 'users')
      .filter(q => q.eq(q.field('supabaseId'), incomingId))
      .first()) as unknown as { _id: string; supabaseId?: string | null } | null

    // Fall back to Convex _id (new-style callers).
    if (!entity) {
      entity = (await ctx.db
        .query(table as 'users')
        .filter(q => q.eq(q.field('_id'), incomingId))
        .first()) as unknown as { _id: string; supabaseId?: string | null } | null
    }
  } catch {
    // Table/index issue — treat the incoming id as the key.
    return incomingId
  }

  if (!entity) return incomingId
  return ((entity.supabaseId as string | null | undefined) ?? entity._id) as string
}

/**
 * Resolve the caller's own follower key (Supabase UUID when available).
 */
export async function resolveFollowerKey(
  ctx: AnyCtx,
  convextUserId: string
): Promise<string | null> {
  const user = await ctx.db.get('users', convextUserId as never)
  if (!user) return null
  return ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? convextUserId
}
