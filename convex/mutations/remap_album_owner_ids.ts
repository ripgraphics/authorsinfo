import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * One-shot migration: rewrite legacy `photo_albums.owner_id` values from
 * Supabase user UUIDs to Convex user `_id`s, so album ownership can be
 * checked purely against Convex identity (no `users.supabaseId` lookups in
 * app code — that column is scheduled for removal).
 *
 * New albums created by the app already store the Convex user id, so this
 * only touches legacy rows imported from Supabase. Idempotent: values that
 * already resolve to a Convex user `_id` are left untouched.
 *
 * Run from the CLI:
 *   npx convex run mutations:remap_album_owner_ids:remapAlbumOwnerIds --deployment local
 */
export const remapAlbumOwnerIds = mutation({
  args: {},
  handler: async (ctx) => {
    const users = (await ctx.db.query('users').collect()) as Array<{
      _id: string
      supabaseId?: string | null
    }>

    // Legacy owner_id (Supabase UUID) -> Convex user _id
    const legacyOwnerToConvex = new Map<string, string>()
    const convexUserIds = new Set<string>()
    for (const u of users) {
      convexUserIds.add(u._id)
      if (u.supabaseId) legacyOwnerToConvex.set(u.supabaseId, u._id)
    }

    const albums = await ctx.db.query('photo_albums').collect()
    let remapped = 0
    let alreadyConvex = 0
    const skipped: string[] = []

    for (const album of albums as Array<{ _id: string; owner_id?: string | null; ownerId?: string | null }>) {
      const rawOwner: string | null = album.owner_id ?? album.ownerId ?? null
      if (!rawOwner) {
        continue
      }

      if (legacyOwnerToConvex.has(rawOwner)) {
        await ctx.db.patch(album._id as never, {
          owner_id: legacyOwnerToConvex.get(rawOwner),
        })
        remapped++
      } else {
        // Already a Convex user _id (or something unknown — never overwrite)
        alreadyConvex++
        skipped.push(rawOwner)
      }
    }

    return {
      totalAlbums: albums.length,
      remapped,
      alreadyConvex,
      // Owners that matched no user by supabaseId — investigate manually.
      unmappedOwners: [...new Set(skipped)],
    }
  },
})
