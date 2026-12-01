import type { MutationCtx, QueryCtx } from '../_generated/server'

type AnyCtx = MutationCtx | QueryCtx

/**
 * Helpers for reading avatar and cover URLs out of the `images` table.
 *
 * The imported data does not populate `profiles.avatar_image_id` — the only
 * reliable link between a user and their picture is
 * `images.metadata.entity_type === 'user'` plus
 * `images.metadata.entity_id === <user uuid>` with
 * `images.metadata.image_type` saying which slot it fills.
 *
 * These live in `shared/` because both `queries/follows.ts` and
 * `queries/users.ts` need them, and a duplicated copy is how `avatar_url`
 * ended up hardcoded to `null` in one place while the other resolved it.
 */

export type ImageMetadata = {
  entity_type?: string | null
  entity_id?: string | null
  image_type?: string | null
}

export type AvatarMap = Map<string, string>

/** Narrow an unknown `metadata` value to the fields we read. */
function asMetadata(value: unknown): ImageMetadata {
  return value && typeof value === 'object' ? (value as ImageMetadata) : {}
}

/**
 * Map user entity ids to avatar URLs in one pass over `images`.
 *
 * Later rows overwrite earlier ones, so the most recently written image for an
 * entity wins — matching the "latest avatar" behaviour the old Supabase join
 * gave us.
 */
export async function resolveAvatarUrls(
  ctx: AnyCtx,
  userIds: readonly string[]
): Promise<AvatarMap> {
  const urlMap: AvatarMap = new Map()
  if (userIds.length === 0) return urlMap

  const wanted = new Set(userIds)
  const images = await ctx.db.query('images').take(3000)

  for (const image of images) {
    const meta = asMetadata((image as { metadata?: unknown }).metadata)
    if (meta.entity_type !== 'user' || meta.image_type !== 'avatar') continue

    const entityId = meta.entity_id
    if (!entityId || !wanted.has(entityId)) continue

    const url = (image as { url?: string | null }).url
    if (url) urlMap.set(entityId, url)
  }

  return urlMap
}

/** Avatar URL for a single user, or null when they have none. */
export async function resolveAvatarUrl(ctx: AnyCtx, userId: string): Promise<string | null> {
  const map = await resolveAvatarUrls(ctx, [userId])
  return map.get(userId) ?? null
}

/**
 * Map entity ids to their cover-image URLs.
 *
 * Covers use the same shape as avatars but `image_type === 'cover'`.
 */
export async function resolveCoverUrls(
  ctx: AnyCtx,
  userIds: readonly string[]
): Promise<AvatarMap> {
  const urlMap: AvatarMap = new Map()
  if (userIds.length === 0) return urlMap

  const wanted = new Set(userIds)
  const images = await ctx.db.query('images').take(3000)

  for (const image of images) {
    const meta = asMetadata((image as { metadata?: unknown }).metadata)
    if (meta.entity_type !== 'user' || meta.image_type !== 'cover') continue

    const entityId = meta.entity_id
    if (!entityId || !wanted.has(entityId)) continue

    const url = (image as { url?: string | null }).url
    if (url) urlMap.set(entityId, url)
  }

  return urlMap
}