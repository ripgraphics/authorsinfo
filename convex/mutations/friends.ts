import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Send a friend request — mirrors `POST /api/friends`.
 * Creates a userFriends row with status 'pending'.
 */
export const addFriend = mutation({
  args: {
    targetUserId: v.string(),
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

    // Resolve target user by supabaseId or _id
    const targetResults = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq('supabaseId', args.targetUserId), q.eq('_id', args.targetUserId)))
      .take(1)
    const target = targetResults[0]
    if (!target) {
      throw new Error('Target user not found')
    }
    const targetKey = target.supabaseId ?? target._id

    if (supabaseUserId === targetKey) {
      throw new Error('Cannot add yourself as a friend')
    }

    // Check for existing friend relationship in either direction
    const existing = await ctx.db
      .query('userFriends')
      .filter(q => q.or(
        q.and(q.eq('userId', supabaseUserId), q.eq('friendId', targetKey)),
        q.and(q.eq('userId', targetKey), q.eq('friendId', supabaseUserId)),
      ))
      .take(1)

    if (existing.length > 0) {
      const status = existing[0].status
      if (status === 'pending') {
        throw new Error('Friend request already pending')
      }
      if (status === 'accepted') {
        throw new Error('Already friends')
      }
    }

    const now = new Date().toISOString()

    await ctx.db.insert('userFriends', {
      userId: supabaseUserId,
      friendId: targetKey,
      status: 'pending',
      requestedBy: supabaseUserId,
      requestedAt: now,
      respondedAt: null,
    })

    return { success: true }
  },
})

/**
 * Accept a pending friend request — mirrors `PATCH /api/friends/pending`.
 */
export const acceptFriend = mutation({
  args: {
    friendId: v.string(),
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

    const friendResults = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq('supabaseId', args.friendId), q.eq('_id', args.friendId)))
      .take(1)
    const friend = friendResults[0]
    if (!friend) {
      throw new Error('Friend not found')
    }
    const friendKey = friend.supabaseId ?? friend._id

    const request = await ctx.db
      .query('userFriends')
      .filter(q => q.and(
        q.eq('userId', friendKey),
        q.eq('friendId', supabaseUserId),
        q.eq('status', 'pending'),
      ))
      .first()

    if (!request) {
      throw new Error('No pending friend request found')
    }

    const now = new Date().toISOString()

    await ctx.db.patch(request._id, {
      status: 'accepted',
      respondedAt: now,
    })

    return { success: true }
  },
})

/**
 * Decline a pending friend request.
 */
export const declineFriend = mutation({
  args: {
    friendId: v.string(),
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

    const friendResults = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq('supabaseId', args.friendId), q.eq('_id', args.friendId)))
      .take(1)
    const friend = friendResults[0]
    if (!friend) {
      throw new Error('Friend not found')
    }
    const friendKey = friend.supabaseId ?? friend._id

    const request = await ctx.db
      .query('userFriends')
      .filter(q => q.and(
        q.eq('userId', friendKey),
        q.eq('friendId', supabaseUserId),
        q.eq('status', 'pending'),
      ))
      .first()

    if (!request) {
      throw new Error('No pending friend request found')
    }

    await ctx.db.delete(request._id)

    return { success: true }
  },
})

/**
 * Remove a friend (or cancel a pending request) — mirrors `DELETE /api/friends`.
 */
export const removeFriend = mutation({
  args: {
    friendId: v.string(),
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

    const friendResults = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq('supabaseId', args.friendId), q.eq('_id', args.friendId)))
      .take(1)
    const friend = friendResults[0]
    if (!friend) {
      throw new Error('Friend not found')
    }
    const friendKey = friend.supabaseId ?? friend._id

    const existing = await ctx.db
      .query('userFriends')
      .filter(q => q.or(
        q.and(q.eq('userId', supabaseUserId), q.eq('friendId', friendKey)),
        q.and(q.eq('userId', friendKey), q.eq('friendId', supabaseUserId)),
      ))
      .first()

    if (!existing) {
      throw new Error('No friend relationship found')
    }

    await ctx.db.delete(existing._id)

    return { success: true }
  },
})
