import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Backfill the `role` column on Convex `users` from imported `profiles` data.
 * Profiles rows have `userId` (Convex _id or Supabase UUID) and `role` field.
 * Users without a profile role default to "user".
 */
export const backfillUserRoles = mutation({
  args: {},
  handler: async (ctx) => {
    const profiles = await ctx.db.query('profiles' as any).collect()
    const users = await ctx.db.query('users').collect()

    // Build a map: userId -> role from profiles
    const profileRoles = new Map<string, string>()
    for (const p of profiles) {
      const userId = (p as { userId?: string }).userId
      const role = (p as { role?: string }).role
      if (userId && role) {
        profileRoles.set(userId, role)
      }
    }

    let updated = 0
    let skipped = 0

    for (const u of users) {
      const userId = u._id as string
      const supabaseId = (u as { supabaseId?: string }).supabaseId

      // Try to find role by Convex _id first, then by supabaseId
      let role = profileRoles.get(userId)
      if (!role && supabaseId) {
        role = profileRoles.get(supabaseId)
      }

      if (!role) {
        skipped++
        continue
      }

      await ctx.db.patch(userId as never, { role })
      updated++
    }

    return { updated, skipped, total: users.length }
  },
})
