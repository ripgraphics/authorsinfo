import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Get activities/posts related to an author's books
 */
export const getAuthorActivities = query({
  args: {
    authorId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10

    // First get books by this author
    const bookAuthors = await ctx.db.query('book_authors').collect()
    const bookIds = bookAuthors
      .filter((ba: any) => ba.authorId === args.authorId || ba.author_id === args.authorId)
      .map((ba: any) => ba.bookId || ba.book_id)

    if (bookIds.length === 0) {
      return []
    }

    // Get posts/activities related to these books
    const posts = await ctx.db.query('posts').collect()
    
    const activities = posts
      .filter((p: any) => {
        const entityId = p.entity_id || p.book_id
        return bookIds.includes(entityId) && p.publish_status === 'published'
      })
      .sort((a: any, b: any) => (b.created_at ?? 0) - (a.created_at ?? 0))
      .slice(0, limit)

    return activities
  },
})

/**
 * Get photo albums for an entity
 */
export const getAlbums = query({
  args: {
    entityId: v.string(),
    entityType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const entityType = args.entityType ?? 'author'
    
    // Get all photo albums
    const albums = await ctx.db.query('photo_albums').collect()
    
    // Filter by entity
    const filtered = albums.filter((a: any) => {
      const entityField = a.entity_id || a.entityId
      return entityField === args.entityId && a.entity_type === entityType
    })

    // Sort by created date descending
    return filtered.sort((a: any, b: any) => (b.created_at ?? 0) - (a.created_at ?? 0))
  },
})

/**
 * Get user-specific feed activities — mirrors `getUserFeedActivities` server action.
 */
export const getUserFeedActivities = query({
  args: {
    userId: v.string(),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20
    const offset = args.offset ?? 0

    const posts = await ctx.db
      .query('posts')
      .filter(q => q.eq(q.field('userId'), args.userId))
      .collect()

    const activities = posts
      .filter((p: any) => p.publishStatus === 'published')
      .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(offset, offset + limit)

    return {
      success: true,
      activities,
      hasMore: activities.length === limit,
    }
  },
})

/**
 * Get public feed activities — mirrors `getPublicFeedActivities` server action.
 */
export const getPublicFeedActivities = query({
  args: {
    currentUserId: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20
    const offset = args.offset ?? 0

    const posts = await ctx.db
      .query('posts')
      .filter(q => q.eq(q.field('visibility'), 'public'))
      .collect()

    const activities = posts
      .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(offset, offset + limit)

    return {
      success: true,
      activities,
      hasMore: activities.length === limit,
    }
  },
})

/**
 * Get engagement data for an activity (likes and comments) — mirrors `getActivityEngagement`.
 */
export const getActivityEngagement = query({
  args: {
    activityId: v.string(),
  },
  handler: async (ctx, args) => {
    const likes = await ctx.db
      .query('activityLikes')
      .filter(q => q.eq(q.field('activityId'), args.activityId))
      .collect()

    const comments = await ctx.db
      .query('activityComments')
      .filter(q => q.eq(q.field('activityId'), args.activityId))
      .collect()

    return {
      success: true,
      engagement: {
        likes: likes.map((l: any) => ({
          id: l._id,
          userId: l.userId,
          createdAt: l.createdAt,
        })),
        comments: comments.map((c: any) => ({
          id: c._id,
          userId: c.userId,
          commentText: c.commentText,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        })),
      },
    }
  },
})

/**
 * Get recent activities for a group (from the activity_stream table).
 */
export const getGroupActivities = query({
  args: {
    groupId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 20, 100))

    // Resolve group to its Supabase ID if needed
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const supabaseGroupId = group.supabaseId ?? group._id

    const allActivities = await ctx.db
      .query('posts')
      .filter(q => q.and(
        q.eq(q.field('entityId'), supabaseGroupId),
        q.eq(q.field('entityType'), 'group'),
      ))
      .order('desc')
      .take(500)

    return allActivities.slice(0, limit) as any[]
  },
})


/**
 * Get photo analytics — mirrors admin dashboard metrics.
 */
export const getPhotoAnalytics = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 50, 100)
    return (await ctx.db.query('photo_analytics' as any).take(limit)) as any[]
  },
})

/**
 * Get AI image analysis results.
 */
export const getAIImageAnalysis = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('ai_image_analysis' as any).collect()
  },
})

/**
 * Get image processing jobs.
 */
export const getImageProcessingJobs = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('image_processing_jobs' as any).collect()
  },
})
