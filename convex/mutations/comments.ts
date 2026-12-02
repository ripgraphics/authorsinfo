import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Create a comment on an entity (book, author, publisher, etc.).
 * Mirrors POST /api/comments Supabase logic.
 */
export const createComment = mutation({
  args: {
    content: v.string(),
    entityId: v.string(),
    entityType: v.string(),
    parentId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) throw new Error('Authentication required')

    // Resolve user supabase id
    const userDoc = await ctx.db.get('users', userId as never)
    if (!userDoc) throw new Error('User not found')
    const supabaseUserId = ((userDoc as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    // Validate parent comment if replying
    if (args.parentId) {
      // Comments in this table use `_id` from schema; search via the generic query
      const candidates = await ctx.db
        .query('comments')
        .filter(q => q.eq(q.field('_id'), args.parentId))
        .take(1)
      if (candidates.length === 0) {
        // Also try matching by whatever `id` field may exist (migration parity)
        const byId = await ctx.db
          .query('comments')
          .filter(q => q.eq(q.field('id'), args.parentId))
          .take(1)
        if (byId.length === 0) {
          throw new Error('Parent comment not found')
        }
      }
    }

    const now = new Date().toISOString()
    const commentId = await ctx.db.insert('comments', {
      user_id: supabaseUserId,
      content: args.content.trim(),
      entity_type: args.entityType,
      entity_id: args.entityId,
      parent_comment_id: args.parentId ?? null,
      created_at: now,
      updated_at: now,
      is_hidden: false,
      is_deleted: false,
    })

    // Increment comment count on the related post if entity_type === 'activity'/'post'
    if (args.entityType === 'activity' || args.entityType === 'post') {
      const postCandidates = await ctx.db
        .query('posts')
        .filter(q => q.or(q.eq(q.field('id'), args.entityId), q.eq(q.field('_id'), args.entityId)))
        .take(1)
      if (postCandidates.length > 0) {
        const post = postCandidates[0]
        const current = Number(post.comment_count ?? post.commentCount ?? 0)
        await ctx.db.patch(post._id, {
          comment_count: current + 1,
          updatedAt: Date.now(),
        } as any)
      }
    }

    return { success: true, commentId }
  },
})
