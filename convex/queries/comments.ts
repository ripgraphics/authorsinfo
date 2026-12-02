import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * List top-level comments for an entity (by entity_id and entity_type).
 * Mirrors the GET /api/comments Supabase logic.
 */
export const listComments = query({
  args: {
    entityId: v.string(),
    entityType: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(Number(args.limit ?? 50), 1), 500)
    const offset = Math.max(Number(args.offset ?? 0), 0)

    // Gather canonical entity-type values (UUID + string aliases used by callers)
    const typeValues = args.entityType ? [args.entityType] : []

    const allComments = await ctx.db.query('comments').collect()

    const filtered = allComments.filter((c: any) => {
      if (c.is_hidden || c.is_deleted) return false
      if (c.parent_comment_id != null) return false
      if (c.entity_id !== args.entityId) return false
      if (typeValues.length > 0) {
        const t = String(c.entity_type ?? '')
        if (!typeValues.some(v => v === t)) return false
      }
      return true
    })

    const sorted = filtered.sort(
      (a: any, b: any) => Number(b.created_at ?? 0) - Number(a.created_at ?? 0)
    )
    const paged = sorted.slice(offset, offset + limit)

    // Build user-id set for a second-pass lookup
    const userIds = new Set<string>()
    for (const c of paged) {
      if (c.user_id) userIds.add(c.user_id)
    }
    const allUsers = await ctx.db.query('users').collect()
    const userMap = new Map<string, any>()
    for (const u of allUsers) {
      const uid = u.supabaseId ?? u._id
      if (uid && !userMap.has(uid)) {
        userMap.set(uid, u)
      }
    }

    const formatComment = (c: any) => {
      const u = c.user_id ? userMap.get(c.user_id) : null
      return {
        id: c.id ?? c._id,
        content: c.content ?? c.comment_text ?? '',
        created_at: c.created_at ?? c.createdAt ?? new Date().toISOString(),
        updated_at: c.updated_at ?? c.updatedAt ?? null,
        user: {
          id: c.user_id ?? u?.supabaseId ?? u?._id ?? null,
          name: (u?.name as string | null) || (u?.email as string | null) || 'User',
          avatar_url: null,
        },
        entity_type: c.entity_type ?? null,
        entity_id: c.entity_id ?? null,
        parent_comment_id: c.parent_comment_id ?? null,
        reply_count: 0,
        replies: [],
      }
    }

    const topLevel = paged.map(formatComment)

    // Resolve descendant replies
    const topLevelIds = new Set(topLevel.map(c => String(c.id)))
    const allReplies = allComments.filter((c: any) => {
      if (c.is_hidden || c.is_deleted) return false
      if (c.parent_comment_id == null) return false
      if (c.entity_id !== args.entityId) return false
      if (typeValues.length > 0) {
        const t = String(c.entity_type ?? '')
        if (!typeValues.some(v => v === t)) return false
      }
      return topLevelIds.has(String(c.parent_comment_id))
    })

    const repliesByParent = new Map<string, typeof topLevel>()
    for (const r of allReplies) {
      const pid = String(r.parent_comment_id)
      if (!repliesByParent.has(pid)) repliesByParent.set(pid, [])
      const fmt = formatComment(r)
      ;(fmt as any).comment_depth = 1
      repliesByParent.get(pid)!.push(fmt)
    }

    const collectReplies = (parentId: string, depth: number): any[] =>
      (repliesByParent.get(parentId) ?? []).flatMap(reply => [
        Object.assign(reply, { comment_depth: Math.min(depth, 2) }),
        ...collectReplies(String(reply.id), depth + 1),
      ])

    for (const c of topLevel) {
      const kids = collectReplies(String(c.id), 1)
      c.replies = kids as any
      c.reply_count = kids.length
    }

    // Total count (all depths, including replies)
    const totalCount = allComments.filter((c: any) => {
      if (c.is_hidden || c.is_deleted) return false
      if (c.entity_id !== args.entityId) return false
      if (typeValues.length > 0) {
        const t = String(c.entity_type ?? '')
        if (!typeValues.some(v => v === t)) return false
      }
      return true
    }).length

    return { comments: topLevel, total_count: totalCount, limit, offset }
  },
})
