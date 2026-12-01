import { query } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * List notifications for the current user — mirrors `GET /api/notifications`.
 * Uses string-based table access since `notifications` is an imported v.any() table.
 */
export const listNotifications = query({
  args: {
    type: v.optional(v.string()),
    isRead: v.optional(v.boolean()),
    isArchived: v.optional(v.boolean()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const limit = args.limit ?? 20
    const offset = args.offset ?? 0

    const all = await ctx.db.query('notifications').collect()
    let filtered = all.filter((n: any) => (n as { supabaseId?: string }).supabaseId === userId)

    if (args.type !== undefined) {
      filtered = filtered.filter((n: any) => n.type === args.type)
    }
    if (args.isRead !== undefined) {
      filtered = filtered.filter((n: any) => n.isRead === args.isRead)
    }
    if (args.isArchived !== undefined) {
      filtered = filtered.filter((n: any) => n.isArchived === args.isArchived)
    }

    const sorted = filtered.sort(
      (a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0)
    )
    const page = sorted.slice(offset, offset + limit)

    return {
      notifications: page,
      total: filtered.length,
      limit,
      offset,
    }
  },
})

/**
 * List push subscriptions for the current user.
 * `push_subscriptions` is an imported v.any() table — string-based access.
 */
export const listPushSubscriptions = query({
  args: {},
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const all = await ctx.db.query('push_subscriptions' as any).collect()
    const subscriptions = all.filter(
      (s: any) => (s as { supabaseId?: string }).supabaseId === userId
    )

    return { subscriptions }
  },
})
