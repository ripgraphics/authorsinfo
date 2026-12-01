import { query } from '../_generated/server'
import { v } from 'convex/values'
import {
  loadFriendshipsFor,
  loadUserMap,
  otherParty,
  resolveUserKey,
} from '../shared/friends'

/**
 * Check if two users are friends.
 */
export const checkFriendship = query({
  args: { userId1: v.string(), userId2: v.string() },
  handler: async (ctx, args) => {
    const [key1, key2] = await Promise.all([
      resolveUserKey(ctx, args.userId1),
      resolveUserKey(ctx, args.userId2),
    ])
    if (!key1 || !key2) return false

    const rows = await loadFriendshipsFor(ctx, key1)
    return rows.some(
      row =>
        row.status === 'accepted' &&
        ((row.userId === key1 && row.friendId === key2) ||
          (row.userId === key2 && row.friendId === key1))
    )
  },
})

/**
 * Check if a user is following another entity.
 */
export const checkFollowing = query({
  args: { followerId: v.string(), targetId: v.string(), entityType: v.string() },
  handler: async (ctx, args) => {
    const followerKey = await resolveUserKey(ctx, args.followerId)
    if (!followerKey) return false

    const table =
      args.entityType === 'user'
        ? 'users'
        : args.entityType === 'author'
          ? 'authors'
          : args.entityType === 'book'
            ? 'books'
            : args.entityType === 'group'
              ? 'groups'
              : args.entityType === 'publisher'
                ? 'publishers'
                : null
    if (!table) return false

    const target =
      (await ctx.db
        .query(table as 'users')
        .filter(q => q.eq(q.field('supabaseId'), args.targetId))
        .first()) ??
      (await ctx.db
        .query(table as 'users')
        .filter(q => q.eq(q.field('_id'), args.targetId))
        .first())
    if (!target) return false

    const targetKey = (target.supabaseId as string | null) ?? target._id

    const follow = await ctx.db
      .query('follows')
      .filter(q => q.and(q.eq(q.field('followerId'), followerKey), q.eq(q.field('followingId'), targetKey)))
      .first()

    return follow !== null
  },
})

/**
 * Get the accepted friends of a user, with the stats the profile UI renders.
 */
export const getFriends = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userKey = await resolveUserKey(ctx, args.userId)
    if (!userKey) return { friends: [], count: 0 }

    const rows = await loadFriendshipsFor(ctx, userKey)
    const accepted = rows.filter(row => row.status === 'accepted')
    if (accepted.length === 0) return { friends: [], count: 0 }

    const userMap = await loadUserMap(ctx)

    const friends = accepted
      .map(row => {
        const otherId = otherParty(row, userKey)
        const user = userMap.get(otherId)
        if (!user) return null
        return {
          id: row._id,
          friend: {
            id: (user.supabaseId as string | null) ?? user._id,
            name: user.name ?? user.email ?? 'Unknown User',
            email: user.email ?? '',
            permalink: user.permalink ?? null,
            avatar_url: user.avatar_url ?? null,
          },
          friendshipDate: row.respondedAt,
          mutualFriendsCount: 0,
          followersCount: 0,
          friendsCount: 0,
          booksReadCount: 0,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => (b.friendshipDate ?? 0) - (a.friendshipDate ?? 0))

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      friends: friends.slice(offset, offset + limit),
      count: friends.length,
    }
  },
})

/**
 * Count the friends two users have in common.
 */
export const getMutualFriendsCount = query({
  args: { userId1: v.string(), userId2: v.string() },
  handler: async (ctx, args) => {
    const [key1, key2] = await Promise.all([
      resolveUserKey(ctx, args.userId1),
      resolveUserKey(ctx, args.userId2),
    ])
    if (!key1 || !key2) return { count: 0 }

    const [rows1, rows2] = await Promise.all([
      loadFriendshipsFor(ctx, key1),
      loadFriendshipsFor(ctx, key2),
    ])

    const friendsOf = (rows: typeof rows1, key: string) =>
      new Set(rows.filter(r => r.status === 'accepted').map(r => otherParty(r, key)))

    const set1 = friendsOf(rows1, key1)
    const set2 = friendsOf(rows2, key2)

    let mutual = 0
    for (const id of set1) {
      if (set2.has(id)) mutual++
    }
    return { count: mutual }
  },
})

/**
 * Friend requests received by a user and still awaiting a response.
 */
export const getPendingFriends = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userKey = await resolveUserKey(ctx, args.userId)
    if (!userKey) return { requests: [], count: 0 }

    const rows = await loadFriendshipsFor(ctx, userKey)
    const pending = rows.filter(row => row.status === 'pending' && row.friendId === userKey)
    if (pending.length === 0) return { requests: [], count: 0 }

    const userMap = await loadUserMap(ctx)

    const requests = pending
      .map(row => {
        const user = userMap.get(row.userId)
        if (!user) return null
        return {
          id: (user.supabaseId as string | null) ?? user._id,
          name: user.name ?? user.email ?? 'Unknown User',
          email: user.email ?? '',
          permalink: user.permalink ?? null,
          avatar_url: user.avatar_url ?? null,
          requestedAt: row.requestedAt,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      requests: requests.slice(offset, offset + limit),
      count: requests.length,
    }
  },
})

/**
 * Friend requests a user has sent that are still awaiting a response.
 */
export const getSentFriendRequests = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userKey = await resolveUserKey(ctx, args.userId)
    if (!userKey) return { requests: [], count: 0 }

    const rows = await loadFriendshipsFor(ctx, userKey)
    const pending = rows.filter(row => row.status === 'pending' && row.userId === userKey)
    if (pending.length === 0) return { requests: [], count: 0 }

    const userMap = await loadUserMap(ctx)

    const requests = pending
      .map(row => {
        const user = userMap.get(row.friendId)
        if (!user) return null
        return {
          id: (user.supabaseId as string | null) ?? user._id,
          name: user.name ?? user.email ?? 'Unknown User',
          email: user.email ?? '',
          permalink: user.permalink ?? null,
          avatar_url: user.avatar_url ?? null,
          requestedAt: row.requestedAt,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      requests: requests.slice(offset, offset + limit),
      count: requests.length,
    }
  },
})
