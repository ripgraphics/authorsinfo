import { query } from '../_generated/server'
import { v } from 'convex/values'
import { resolveAvatarUrls } from '../shared/images'

/**
 * Get timeline activities for an entity (user, author, book, etc.).
 * Reads posts where entity_type and entity_id match, resolving permalink→supabaseId
 * when necessary. Projects into the shape expected by the UI.
 */
export const getTimelineActivities = query({
  args: {
    entityType: v.string(),
    entityId: v.string(),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 20, 100))
    const offset = Math.max(0, args.offset ?? 0)

    let resolvedEntityId = args.entityId
    try {
      const candidateTable =
        args.entityType === 'user' ? 'users' : `${args.entityType}s` as 'users' | 'authors' | 'books'
      const row = await ctx.db
        .query(candidateTable)
        .filter(q => q.or(q.eq(q.field('supabaseId'), args.entityId), q.eq(q.field('_id'), args.entityId)))
        .first()
      if (row) resolvedEntityId = (row.supabaseId as string) ?? (row as any)._id
    } catch {
      // entityId might already match posts directly.
    }

    const isPublicOnly = !(await ctx.auth.getUserIdentity())

    const allPosts = await ctx.db
      .query('posts')
      .filter(q => q.and(
        q.eq(q.field('entity_type'), args.entityType),
        q.eq(q.field('entity_id'), resolvedEntityId),
        q.or(q.eq(q.field('publish_status'), 'published'), q.eq(q.field('publish_status'), null)),
      ))
      .order('desc')
      .take(500)

    const posts = isPublicOnly
      ? allPosts.filter((p: any) => p.visibility === 'public')
      : allPosts

    const sliced = posts.slice(offset, offset + limit)

    const userIds = [...new Set(sliced.map((p: any) => p.user_id).filter(Boolean))]
    const avatarMap = userIds.length > 0
      ? await resolveAvatarUrls(ctx, userIds)
      : new Map<string, string>()

    const activities = sliced.map((row: any) => ({
      id: row._id,
      user_id: row.user_id ?? null,
      user_name: null,
      user_avatar_url: avatarMap.get(row.user_id ?? '') ?? null,
      activity_type: 'post_created',
      data: row.metadata ?? {},
      created_at: row.created_at,
      is_public: row.visibility === 'public',
      like_count: 0,
      comment_count: 0,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      content_type: row.content_type ?? null,
      image_url: row.image_url ?? null,
      text: row.content ?? null,
      visibility: row.visibility ?? 'public',
      content_summary: row.content_summary ?? null,
      link_url: row.link_url ?? null,
      hashtags: row.hashtags ?? null,
      share_count: row.share_count ?? 0,
      view_count: row.view_count ?? 0,
      engagement_score: row.engagement_score ?? 0,
      metadata: row.metadata ?? {},
      user_reaction_type: null,
      user_has_reacted: false,
      is_liked: false,
    }))

    return {
      activities,
      pagination: { limit, offset, count: activities.length },
    }
  },
})
