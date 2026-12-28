import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * One-time sync of the `profiles` and `users` columns the original Supabase
 * import dropped, backfilled from the live Supabase data (546 rows).
 *
 * Adds to profiles: role, languagePreference, profileCompletionPercentage,
 * profileVisibility, lastProfileUpdate, bio, avatar_image_id,
 * cover_image_id (re-synced), and permalink via the users table.
 * Idempotent: re-running recomputes the same values.
 */
export const syncProfileColumnsFromSupabase = mutation({
  args: {
    rows: v.array(
      v.object({
        userId: v.string(),
        bio: v.optional(v.string()),
        role: v.optional(v.string()),
        languagePreference: v.optional(v.string()),
        profileCompletionPercentage: v.optional(v.number()),
        lastProfileUpdate: v.optional(v.string()),
        profileVisibility: v.optional(v.string()),
        avatarImageId: v.optional(v.string()),
        coverImageId: v.optional(v.string()),
        permalink: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const profiles = await ctx.db.query('profiles').collect()
    const users = await ctx.db.query('users').collect()

    const profileByUser = new Map<string, string>()
    for (const p of profiles as Array<{ _id: string; userId?: string | null; supabaseId?: string | null }>) {
      if (p.userId) profileByUser.set(p.userId, p._id)
      if (p.supabaseId) profileByUser.set(p.supabaseId, p._id)
    }

    const userBySupabaseId = new Map<string, string>()
    for (const u of users as Array<{ _id: string; supabaseId?: string | null }>) {
      if (u.supabaseId) userBySupabaseId.set(u.supabaseId, u._id)
    }

    let syncedProfiles = 0
    let syncedUsers = 0

    for (const row of args.rows) {
      const profileId = profileByUser.get(row.userId)
      if (profileId) {
        const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() }
        if (row.bio !== undefined) patch.bio = row.bio
        if (row.role) patch.role = row.role
        if (row.languagePreference) patch.languagePreference = row.languagePreference
        if (row.profileCompletionPercentage !== undefined) patch.profileCompletionPercentage = row.profileCompletionPercentage
        if (row.lastProfileUpdate) patch.lastProfileUpdate = row.lastProfileUpdate
        if (row.profileVisibility) patch.profileVisibility = row.profileVisibility
        // Re-sync image ids only where Supabase has them (don't clobber the backfilled ones with null)
        if (row.avatarImageId) patch.avatar_image_id = row.avatarImageId
        if (row.coverImageId) patch.cover_image_id = row.coverImageId
        await ctx.db.patch(profileId as never, patch)
        syncedProfiles++
      }

      if (row.permalink) {
        const userId = userBySupabaseId.get(row.userId)
        if (userId) {
          await ctx.db.patch(userId as never, { permalink: row.permalink, updatedAt: Date.now() })
          syncedUsers++
        }
      }
    }

    return { syncedProfiles, syncedUsers }
  },
})
