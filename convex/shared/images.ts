import type { MutationCtx, QueryCtx } from '../_generated/server'

type AnyCtx = MutationCtx | QueryCtx

export type AvatarMap = Map<string, string>

/**
 * Resolve avatar and cover URLs for a set of user entity ids.
 *
 * Single source of truth: the `profiles` table columns
 * `avatar_image_id` / `cover_image_id` (maintained by the upload mutation
 * and the one-time backfill), joined to `images.url`. The old
 * `images.metadata` scanning approach is gone — it only matched rows tagged
 * `entity_type: 'user'`, silently dropped avatars uploaded through the
 * author flow, and cost a 3000-row scan per call.
 *
 * Accepted caller keys: the user's Supabase UUID (primary), `userId`,
 * Convex `_id`, and `permalink` when present.
 */
async function resolveEntityImageUrls(
  ctx: AnyCtx,
  userIds: readonly string[],
  pick: (profile: Record<string, unknown>) => string | null,
): Promise<AvatarMap> {
  const urlMap = new Map<string, string>()
  if (userIds.length === 0) return urlMap

  const wanted = new Set(userIds)

  const profiles = await ctx.db.query('profiles').collect()
  const images = await ctx.db.query('images').take(3000)

  // Image id -> url. Rows carry a Convex `_id` and, for imported rows, a
  // legacy `id` (the original Supabase UUID the profile column points to).
  const urlByImageId = new Map<string, string>()
  for (const image of images as Array<Record<string, unknown>>) {
    const url = typeof image.url === 'string' ? image.url : null
    if (!url) continue
    if (typeof image._id === 'string') urlByImageId.set(image._id, url)
    if (typeof image.id === 'string') urlByImageId.set(image.id, url)
  }

  for (const profile of profiles as Array<Record<string, unknown>>) {
    const imageId = pick(profile)
    if (!imageId) continue
    const url = urlByImageId.get(imageId)
    if (!url) continue

    const keys = [profile.supabaseId, profile.userId, profile._id, profile.permalink].filter(
      (k): k is string => typeof k === 'string' && k !== ''
    )
    for (const key of keys) {
      if (wanted.has(key)) urlMap.set(key, url)
    }
  }

  return urlMap
}

/**
 * Map user entity ids to avatar URLs via `profiles.avatar_image_id`.
 * Returns an empty map for users whose column is unset.
 */
export async function resolveAvatarUrls(
  ctx: AnyCtx,
  userIds: readonly string[]
): Promise<AvatarMap> {
  return resolveEntityImageUrls(
    ctx,
    userIds,
    (p) => (typeof p.avatar_image_id === 'string' ? p.avatar_image_id : null),
  )
}

/** Avatar URL for a single user, or null when they have none. */
export async function resolveAvatarUrl(ctx: AnyCtx, userId: string): Promise<string | null> {
  const map = await resolveAvatarUrls(ctx, [userId])
  return map.get(userId) ?? null
}

/**
 * Map user entity ids to their cover-image URL via `profiles.cover_image_id`.
 */
export async function resolveCoverUrls(
  ctx: AnyCtx,
  userIds: readonly string[]
): Promise<AvatarMap> {
  return resolveEntityImageUrls(
    ctx,
    userIds,
    (p) => (typeof p.cover_image_id === 'string' ? p.cover_image_id : null),
  )
}

/**
 * Map image ids to their `images.url` — for entity cover/logo ids that are
 * stored directly on entity tables (e.g. `groups.cover_image_id`).
 * Imported image rows carry both a Convex `_id` and a legacy `id`
 * (the original Supabase UUID the column points to); both resolve.
 */
export async function resolveImageUrlsById(
  ctx: AnyCtx,
  imageIds: readonly string[]
): Promise<AvatarMap> {
  const urlMap = new Map<string, string>()
  if (imageIds.length === 0) return urlMap

  const wanted = new Set(imageIds)
  const images = await ctx.db.query('images').take(3000)
  for (const image of images as Array<Record<string, unknown>>) {
    const url = typeof image.url === 'string' ? image.url : null
    if (!url) continue
    if (typeof image._id === 'string' && wanted.has(image._id)) urlMap.set(image._id, url)
    if (typeof image.id === 'string' && wanted.has(image.id)) urlMap.set(image.id, url)
  }

  return urlMap
}
