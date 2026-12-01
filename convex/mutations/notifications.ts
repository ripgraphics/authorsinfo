import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Create a notification — mirrors `POST /api/notifications`.
 * `notifications` is an imported v.any() table — string-based access.
 */
export const createNotification = mutation({
  args: {
    userId: v.string(),
    type: v.string(),
    title: v.string(),
    message: v.string(),
    data: v.optional(v.any()),
    link: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    const notification = await ctx.db.insert('notifications', {
      supabaseId: userId,
      type: args.type,
      title: args.title,
      message: args.message,
      data: args.data ?? null,
      link: args.link ?? null,
      isRead: false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    })

    return { success: true, notification }
  },
})

/**
 * Mark a notification as read.
 */
export const markNotificationRead = mutation({
  args: {
    notificationId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const notification = await ctx.db.get('notifications', args.notificationId as never)
    if (!notification || (notification as { supabaseId?: string }).supabaseId !== userId) {
      throw new Error('Notification not found')
    }

    await ctx.db.patch(args.notificationId as never, {
      isRead: true,
      updatedAt: new Date().toISOString(),
    })

    return { success: true }
  },
})

/**
 * Register a push subscription — mirrors `POST /api/push-subscriptions`.
 * `push_subscriptions` is an imported v.any() table — string-based access.
 */
export const registerPushSubscription = mutation({
  args: {
    deviceType: v.string(),
    endpoint: v.string(),
    p256dh: v.optional(v.string()),
    auth: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    const all = await ctx.db.query('push_subscriptions' as any).collect()
    const existing = all.find(
      (s: any) =>
        (s as { supabaseId?: string }).supabaseId === userId &&
        (s as { endpoint?: string }).endpoint === args.endpoint
    )

    if (existing) {
      await ctx.db.patch(existing._id, {
        lastUsedAt: now,
        deviceType: args.deviceType,
        p256dh: args.p256dh ?? null,
        auth: args.auth ?? null,
      })
      return { success: true, subscription: existing }
    }

    const subscription = await ctx.db.insert('push_subscriptions' as any, {
      supabaseId: userId,
      deviceType: args.deviceType,
      endpoint: args.endpoint,
      p256dh: args.p256dh ?? null,
      auth: args.auth ?? null,
      createdAt: now,
      lastUsedAt: now,
    })

    return { success: true, subscription }
  },
})
