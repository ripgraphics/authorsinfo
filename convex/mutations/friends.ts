import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'
import { loadFriendshipsFor, resolveUserKey } from '../shared/friends'

/**
 * Resolve the signed-in caller to the Supabase UUID used as the foreign key in
 * `friends` rows.
 */
async function requireCallerKey(ctx: any): Promise<string> {
  const userId = await getAuthUserId(ctx, c.auth)
  if (userId === null) {
    throw new Error('Authentication required')
  }
  const user = await ctx.db.get('users', userId as never)
  if (!user) {
    throw new Error('User not found')
  }
  return ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId
}

/**
 * Send a friend request — mirrors `POST /api/friends`.
 */
export const addFriend = mutation({
  args: { targetUserId: v.string() },
  handler: async (ctx, args) => {
    const callerKey = await requireCallerKey(ctx)
    const targetKey = await resolveUserKey(ctx, args.targetUserId)
    if (!targetKey) {
      throw new Error('Target user not found')
    }
    if (callerKey === targetKey) {
      throw new Error('Cannot add yourself as a friend')
    }

    const existing = await loadFriendshipsFor(ctx, callerKey)
    const match = existing.find(
      row =>
        (row.userId === callerKey && row.friendId === targetKey) ||
        (row.userId === targetKey && row.friendId === callerKey)
    )
    if (match) {
      if (match.status === 'pending') throw new Error('Friend request already pending')
      if (match.status === 'accepted') throw new Error('Already friends')
    }

    const now = new Date().toISOString()
    await ctx.db.insert('friends', {
      user_id: callerKey,
      friend_id: targetKey,
      status: 'pending',
      requested_by: callerKey,
      requested_at: now,
      responded_at: null,
      created_at: now,
      updated_at: now,
    })

    return { success: true }
  },
})

/**
 * Accept a pending friend request — mirrors `PATCH /api/friends/pending`.
 */
export const acceptFriend = mutation({
  args: { friendId: v.string() },
  handler: async (ctx, args) => {
    const callerKey = await requireCallerKey(ctx)
    const friendKey = await resolveUserKey(ctx, args.friendId)
    if (!friendKey) {
      throw new Error('Friend not found')
    }

    const rows = await loadFriendshipsFor(ctx, callerKey)
    const request = rows.find(
      row => row.userId === friendKey && row.friendId === callerKey && row.status === 'pending'
    )
    if (!request) {
      throw new Error('No pending friend request found')
    }

    const now = new Date().toISOString()
    await ctx.db.patch(request._id as never, {
      status: 'accepted',
      responded_at: now,
      updated_at: now,
    })

    return { success: true }
  },
})

/**
 * Decline a pending friend request.
 */
export const declineFriend = mutation({
  args: { friendId: v.string() },
  handler: async (ctx, args) => {
    const callerKey = await requireCallerKey(ctx)
    const friendKey = await resolveUserKey(ctx, args.friendId)
    if (!friendKey) {
      throw new Error('Friend not found')
    }

    const rows = await loadFriendshipsFor(ctx, callerKey)
    const request = rows.find(
      row => row.userId === friendKey && row.friendId === callerKey && row.status === 'pending'
    )
    if (!request) {
      throw new Error('No pending friend request found')
    }

    await ctx.db.delete(request._id as never)
    return { success: true }
  },
})

/**
 * Remove a friend (or cancel a pending request) — mirrors `DELETE /api/friends`.
 */
export const removeFriend = mutation({
  args: { friendId: v.string() },
  handler: async (ctx, args) => {
    const callerKey = await requireCallerKey(ctx)
    const friendKey = await resolveUserKey(ctx, args.friendId)
    if (!friendKey) {
      throw new Error('Friend not found')
    }

    const rows = await loadFriendshipsFor(ctx, callerKey)
    const existing = rows.find(
      row =>
        (row.userId === callerKey && row.friendId === friendKey) ||
        (row.userId === friendKey && row.friendId === callerKey)
    )
    if (!existing) {
      throw new Error('No friend relationship found')
    }

    await ctx.db.delete(existing._id as never)
    return { success: true }
  },
})
