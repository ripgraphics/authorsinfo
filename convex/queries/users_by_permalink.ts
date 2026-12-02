import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Find a user by Supabase UUID, Convex _id, or permalink.
 * Mirrors getUserIdFromPermalinkServer().
 */
export const getUserByPermalinkOrId = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        args.id
      )

    let results: any[]

    if (isUuid) {
      results = await ctx.db
        .query('users')
        .filter(q => q.or(q.eq(q.field('supabaseId'), args.id), q.eq(q.field('_id'), args.id)))
        .take(1)
    } else {
      results = await ctx.db
        .query('users')
        .filter(q => q.eq(q.field('permalink'), args.id))
        .take(1)
    }

    return results[0] ?? null
  },
})
