import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Create an activity/post — mirrors Supabase `createActivity` server action.
 */
export const createActivity = mutation({
  args: {
    activityType: v.string(),
    entityType: v.optional(v.string()),
    entityId: v.optional(v.string()),
    isPublic: v.optional(v.boolean()),
    metadata: v.optional(v.any()),
    groupId: v.optional(v.string()),
    bookId: v.optional(v.string()),
    authorId: v.optional(v.string()),
    eventId: v.optional(v.string()),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    await ctx.db.insert('posts', {
      userId: supabaseUserId,
      activityType: args.activityType,
      entityType: args.entityType ?? 'unknown',
      entityId: args.entityId ?? null,
      visibility: args.isPublic === false ? 'private' : 'public',
      metadata: args.metadata ?? {},
      groupId: args.groupId ?? null,
      bookId: args.bookId ?? null,
      authorId: args.authorId ?? null,
      eventId: args.eventId ?? null,
      content: args.content ?? args.metadata?.text ?? args.metadata?.content ?? '',
      publishStatus: 'published',
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    return { success: true }
  },
})

/**
 * Toggle like on an activity/post — mirrors `toggle_activity_like` RPC.
 */
export const toggleActivityLike = mutation({
  args: {
    activityId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const existing = await ctx.db
      .query('activityLikes')
      .filter(q => q.and(q.eq(q.field('activityId'), args.activityId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
      const count = await ctx.db
        .query('activityLikes')
        .filter(q => q.eq(q.field('activityId'), args.activityId))
        .collect()
      return { success: true, result: { action: 'unliked', likeCount: count.length, isLiked: false } }
    }

    await ctx.db.insert('activityLikes', {
      activityId: args.activityId,
      userId: supabaseUserId,
      createdAt: new Date().toISOString(),
    })
    const count = await ctx.db
      .query('activityLikes')
      .filter(q => q.eq(q.field('activityId'), args.activityId))
      .collect()
    return { success: true, result: { action: 'liked', likeCount: count.length, isLiked: true } }
  },
})

/**
 * Add a comment to an activity/post — mirrors `add_activity_comment` RPC.
 */
export const addActivityComment = mutation({
  args: {
    activityId: v.string(),
    commentText: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    if (!args.commentText || args.commentText.trim().length === 0) {
      throw new Error('Comment text is required')
    }

    await ctx.db.insert('activityComments', {
      activityId: args.activityId,
      userId: supabaseUserId,
      commentText: args.commentText.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    const count = await ctx.db
      .query('activityComments')
      .filter(q => q.eq(q.field('activityId'), args.activityId))
      .collect()

    return { success: true, result: { commentId: 'new', commentCount: count.length } }
  },
})
