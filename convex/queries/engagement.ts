import { query, mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

// ── Queries ──────────────────────────────────────────────────────────────────

/**
 * Get engagement stats for an entity — mirrors the `get_entity_engagement()`
 * Supabase RPC called by GET /api/engagement.
 */
export const getEntityEngagement = query({
  args: {
    entityType: v.string(),
    entityId: v.string(),
  },
  handler: async (ctx, args) => {
    const likes = await ctx.db
      .query('likes')
      .filter(q => q.and(q.eq(q.field('entity_id'), args.entityId), q.eq(q.field('entity_type'), args.entityType)))
      .collect()

    const comments = await ctx.db
      .query('comments')
      .filter(q => q.and(q.eq(q.field('entity_id'), args.entityId), q.eq(q.field('entity_type'), args.entityType)))
      .collect()

    // Top-level comments only
    const topLevel = comments.filter((c: any) => c.parent_comment_id == null)

    return {
      likes_count: likes.length,
      comments_count: topLevel.length,
      unique_reactors_count: likes.length,
      unique_commenters_count: new Set(topLevel.map((c: any) => c.user_id)).size,
      recent_likes: likes.slice(-10).map((l: any) => ({
        user_id: l.user_id,
        reaction_type: 'like',
        created_at: l.created_at ?? l.createdAt ?? new Date().toISOString(),
      })),
      recent_comments: topLevel.slice(-10).map((c: any) => ({
        id: c.id ?? c._id,
        user_id: c.user_id,
        comment_text: c.content ?? c.comment_text ?? '',
        created_at: c.created_at ?? c.createdAt ?? new Date().toISOString(),
        parent_comment_id: c.parent_comment_id ?? null,
      })),
    }
  },
})

// ── Mutations ────────────────────────────────────────────────────────────────

/**
 * Toggle a like on an entity.
 * Mirrors `toggle_entity_like` Supabase RPC.
 */
export const toggleLike = mutation({
  args: {
    entityType: v.string(),
    entityId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) throw new Error('Authentication required')

    const userDoc = await ctx.db.get('users', userId as never)
    if (!userDoc) throw new Error('User not found')
    const supabaseUserId = ((userDoc as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const existing = await ctx.db
      .query('likes')
      .filter(q => q.and(q.eq(q.field('user_id'), supabaseUserId), q.eq(q.field('entity_type'), args.entityType), q.eq(q.field('entity_id'), args.entityId)))
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
      return { liked: false }
    }

    await ctx.db.insert('likes', {
      user_id: supabaseUserId,
      entity_type: args.entityType,
      entity_id: args.entityId,
      created_at: new Date().toISOString(),
    })
    return { liked: true }
  },
})

/**
 * Add a comment to an entity.
 * Mirrors `add_entity_comment` Supabase RPC.
 */
export const addComment = mutation({
  args: {
    entityType: v.string(),
    entityId: v.string(),
    commentText: v.string(),
    parentCommentId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) throw new Error('Authentication required')

    const userDoc = await ctx.db.get('users', userId as never)
    if (!userDoc) throw new Error('User not found')
    const supabaseUserId = ((userDoc as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const trimmed = args.commentText.trim()
    if (trimmed.length === 0) throw new Error('Comment content is required')
    if (trimmed.length > 1500) throw new Error('Comment too long (max 1500 characters)')

    const now = new Date().toISOString()
    const commentId = await ctx.db.insert('comments', {
      user_id: supabaseUserId,
      content: trimmed,
      entity_type: args.entityType,
      entity_id: args.entityId,
      parent_comment_id: args.parentCommentId ?? null,
      created_at: now,
      updated_at: now,
      is_hidden: false,
      is_deleted: false,
    })

    return { commentId }
  },
})

/**
 * Placeholder for share engagement.
 * Shares table isn't wired yet; returns an acknowledgement.
 */
export const shareEntity = mutation({
  args: {
    entityType: v.string(),
    entityId: v.string(),
  },
  handler: async (_ctx, _args) => {
    return { shared: true, note: 'Share functionality coming soon' }
  },
})

/**
 * Placeholder for bookmark engagement.
 * Bookmarks table isn't wired yet; returns an acknowledgement.
 */
export const bookmarkEntity = mutation({
  args: {
    entityType: v.string(),
    entityId: v.string(),
  },
  handler: async (_ctx, _args) => {
    return { bookmarked: true, note: 'Bookmark functionality coming soon' }
  },
})
