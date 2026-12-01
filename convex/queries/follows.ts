import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Get follower information for an entity (author, book, user, group)
 */
export const getFollowers = query({
  args: {
    entityId: v.string(),
    entityType: v.string(), // 'author', 'book', 'user', 'group'
    page: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    // Resolve entity to Convex _id
    let entityResults
    if (args.entityType === 'user') {
      entityResults = await ctx.db
        .query('users')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'author') {
      entityResults = await ctx.db
        .query('authors')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'book') {
      entityResults = await ctx.db
        .query('books')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'group') {
      entityResults = await ctx.db
        .query('groups')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    }

    const entity = entityResults?.[0]
    if (!entity) return { followers: [], count: 0, page, limit }

    const entitySupabaseId = entity.supabaseId ?? entity._id
    const followResults = await ctx.db
      .query('follows')
      .filter(q => q.eq('followingId', entitySupabaseId))
      .take(500)

    const total = followResults.length
    const followers = followResults.slice(offset, offset + limit)

    return { followers, count: total, page, limit }
  },
})

/**
 * Get follower count for an entity
 */
export const getFollowersCount = query({
  args: {
    entityId: v.string(),
    entityType: v.string(),
  },
  handler: async (ctx, args) => {
    let entityResults
    if (args.entityType === 'user') {
      entityResults = await ctx.db
        .query('users')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'author') {
      entityResults = await ctx.db
        .query('authors')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'book') {
      entityResults = await ctx.db
        .query('books')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    } else if (args.entityType === 'group') {
      entityResults = await ctx.db
        .query('groups')
        .filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId)))
        .take(1)
    }

    const entity = entityResults?.[0]
    if (!entity) return { count: 0 }

    const entitySupabaseId = entity.supabaseId ?? entity._id
    const count = await ctx.db
      .query('follows')
      .filter(q => q.eq('followingId', entitySupabaseId))
      .take(500)
      .then(r => r.length)

    return { count }
  },
})

/**
 * Check if current user is following an entity
 */
export const checkFollowStatus = query({
  args: {
    entityId: v.string(),
    entityType: v.string(),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    // Resolve both user and entity
    const [userResults, entityResults] = await Promise.all([
      ctx.db.query('users').filter(q => q.or(q.eq('supabaseId', args.userId), q.eq('_id', args.userId))).take(1),
      (() => {
        if (args.entityType === 'user') return ctx.db.query('users').filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId))).take(1)
        if (args.entityType === 'author') return ctx.db.query('authors').filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId))).take(1)
        if (args.entityType === 'book') return ctx.db.query('books').filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId))).take(1)
        if (args.entityType === 'group') return ctx.db.query('groups').filter(q => q.or(q.eq('supabaseId', args.entityId), q.eq('_id', args.entityId))).take(1)
        return Promise.resolve([])
      })(),
    ])

    const user = userResults[0]
    const entity = entityResults[0]
    if (!user || !entity) return { isFollowing: false }

    const userSupabaseId = user.supabaseId ?? user._id
    const entitySupabaseId = entity.supabaseId ?? entity._id
    const followResults = await ctx.db
      .query('follows')
      .filter(q => q.and(q.eq('followerId', userSupabaseId), q.eq('followingId', entitySupabaseId)))
      .take(1)

    return { isFollowing: followResults.length > 0 }
  },
})

// ════════════════════════════════════════════════════════════════
// Read-layer queries (mirror `lib/follows-server.ts` legacy shapes)
// Follow rows are keyed on (followerId, followingId); `targetTypeId`
// was not imported (followTargetTypes table is seeded, see
// `seedFollowTargetTypes` mutation) and is used for validation only.
// ════════════════════════════════════════════════════════════════

/** Follower entry in the legacy shape expected by the read layer. */
export interface ConvexFollowerEntry {
  id: string
  name: string
  email: string
  permalink: string | null
  avatar_url: string | null
  followers_count: number
  friends_count: number
  books_read_count: number
  followSince: string | null
}

/**
 * Followers of an entity, with joined user details — legacy
 * `getFollowers(followingId, targetType, page, limit)` shape.
 */
export const listFollowersRich = query({
  args: {
    followingId: v.string(),
    page: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const page = args.page ?? 1
    const limit = args.limit ?? 10

    const allFollows = await ctx.db.query('follows').collect()
    const followRows = allFollows.filter(
      f => ((f as { followingId?: string }).followingId ?? '') === args.followingId
    )
    const total = followRows.length
    const paged = followRows.slice((page - 1) * limit, page * limit)

    // Resolve follower user docs (users.supabaseId = follow.followerId)
    const followerIds = paged.map(f => (f as { followerId?: string }).followerId as string)
    const allUsers = await ctx.db.query('users').collect()
    const userBySupabaseId = new Map(
      allUsers.map(u => [((u as { supabaseId?: string | null; _id?: string }).supabaseId ?? (u as { _id: string })._id) as string, u])
    )

    // Per-follower metrics (users who follow them)
    const followersCountMap = new Map<string, number>()
    const idSet = new Set(followerIds)
    for (const f of allFollows) {
      const k = ((f as { followingId?: string }).followingId ?? '') as string
      if (idSet.has(k)) followersCountMap.set(k, (followersCountMap.get(k) ?? 0) + 1)
    }

    // Resolve avatar URLs from the images table
    const avatarUrlMap = await resolveAvatarUrls(ctx, followerIds)

    const followers: ConvexFollowerEntry[] = paged.map(row => {
      const uid = (row.followerId as string) ?? ''
      const u = userBySupabaseId.get(uid)
      return {
        id: uid,
        name: u?.name ?? 'Unknown User',
        email: u?.email ?? 'unknown@email.com',
        permalink: (u as { permalink?: string | null } | null)?.permalink ?? null,
        avatar_url: avatarUrlMap.get(uid) ?? null,
        followers_count: followersCountMap.get(uid) ?? 0,
        friends_count: 0,
        books_read_count: 0,
        followSince: (row.createdAt as string | null | undefined) ?? null,
      }
    })

    return { followers, count: total, page, limit }
  },
})

/**
 * Follower count for an entity — legacy `getFollowersCount(id, type)` shape.
 */
export const countFollows = query({
  args: {
    followingId: v.string(),
  },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query('follows')
      .withIndex('by_following', q => q.eq('followingId', args.followingId))
      .collect()
    return { count: rows.length }
  },
})

/**
 * Mutual friends count — friends of `currentUserId` who also follow the
 * entity. `userFriends` is empty in the imported data, so this returns 0
 * until friend data lands in Convex.
 */
export const countMutualFriends = query({
  args: {
    followingId: v.string(),
    currentUserId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!args.currentUserId) return { count: 0 }

    const friendships = await ctx.db
      .query('userFriends')
      .filter(
        q =>
          q.and(
            q.or(q.eq('userId', args.currentUserId), q.eq('friendId', args.currentUserId)),
            q.or(q.eq('status', 'accepted'))
          )
      )
      .collect()
    const friendIds = new Set<string>()
    for (const f of friendships) {
      const a = (f.userId as string | undefined) ?? ''
      const b = (f.friendId as string | undefined) ?? ''
      friendIds.add(a === args.currentUserId ? b : a)
    }
    friendIds.delete(args.currentUserId)
    if (friendIds.size === 0) return { count: 0 }

    const follows = await ctx.db
      .query('follows')
      .withIndex('by_following', q => q.eq('followingId', args.followingId))
      .collect()
    let count = 0
    for (const row of follows) {
      if (friendIds.has((row.followerId as string) ?? '')) count++
    }
    return { count }
  },
})

/** All follow target types — legacy `getFollowTargetTypes()` shape. */
export const listFollowTargetTypes = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('followTargetTypes').collect()
    return rows.map(r => ({
      id: ((r as { id?: string; _id?: string }).id ?? (r as { _id?: string })._id ?? '') as string,
      name: ((r as { name?: string }).name ?? '') as string,
      description: ((r as { description?: string | null }).description ?? null) as string | null,
    }))
  },
})

/** One follow target type by name — legacy `getFollowTargetType(name)` shape. */
export const getFollowTargetTypeByName = query({
  args: {
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('followTargetTypes')
      .filter(q => q.eq('name', args.name))
      .first()
    if (!row) return null
    return {
      id: ((row as { id?: string; _id?: string }).id ?? (row as { _id?: string })._id ?? '') as string,
      name: ((row as { name?: string }).name ?? args.name) as string,
      description: ((row as { description?: string | null }).description ?? null) as string | null,
    }
  },
})

/**
 * Resolve a list of user IDs to their avatar URLs from the `images` table.
 * Avatars are stored with metadata.entity_type === 'user' and
 * metadata.image_type === 'avatar', keyed by metadata.entity_id.
 */
async function resolveAvatarUrls(
  ctx: any,
  userIds: string[]
): Promise<Map<string, string | null>> {
  const urlMap = new Map<string, string | null>()
  if (userIds.length === 0) return urlMap

  // Batch-fetch all images once and filter in-memory for efficiency.
  const allImages = await ctx.db.query('images').collect()
  for (const img of allImages) {
    const meta = (img.metadata && typeof img.metadata === 'object') ? img.metadata : {}
    if (meta.entity_type !== 'user' || meta.image_type !== 'avatar') continue
    const entityId = meta.entity_id as string | null | undefined
    if (!entityId) continue
    // Store only the URL; pick the newest image per entity by keeping the last one seen.
    urlMap.set(entityId, img.url ?? null)
  }
  return urlMap
}

