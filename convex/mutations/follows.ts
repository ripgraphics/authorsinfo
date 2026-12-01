import { mutation, query } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'
import { resolveEntityKey, resolveFollowerKey } from '../shared/follows'

// Follow state is keyed on (followerId, followingId) using Supabase-UUID keys.
// `targetType` is stored as metadata for the UI.

/**
 * Follow an entity (author, book, user, publisher, group, custom shelf).
 * Mirrors the Supabase RPC `insert_follow_record`.
 */
export const followEntity = mutation({
  args: {
    followingId: v.string(),
    targetType: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const followerId = await resolveFollowerKey(ctx, userId as string)
    if (!followerId) {
      throw new Error('User not found')
    }

    const followingKey = await resolveEntityKey(ctx, args.targetType, args.followingId)
    if (!followingKey) {
      throw new Error('Entity not found')
    }

    // Prevent self-follow
    if (followerId === followingKey) {
      throw new Error('You cannot follow yourself')
    }

    const existing = await ctx.db
      .query('follows')
      .filter(
        q => q.and(q.eq(q.field('followerId'), followerId), q.eq(q.field('followingId'), followingKey))
      )
      .first()
    if (existing) {
      throw new Error('Already following this entity')
    }

    await ctx.db.insert('follows', {
      followerId,
      followingId: followingKey,
      targetType: args.targetType,
      createdAt: new Date().toISOString(),
    })

    return { success: true }
  },
})

/**
 * Unfollow an entity.
 * Mirrors the Supabase RPC `delete_follow_record`.
 */
export const unfollowEntity = mutation({
  args: {
    followingId: v.string(),
    targetType: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const followerId = await resolveFollowerKey(ctx, userId as string)
    if (!followerId) {
      throw new Error('User not found')
    }

    const followingKey = await resolveEntityKey(ctx, args.targetType, args.followingId)
    if (!followingKey) {
      throw new Error('Entity not found')
    }

    const existing = await ctx.db
      .query('follows')
      .filter(
        q => q.and(q.eq(q.field('followerId'), followerId), q.eq(q.field('followingId'), followingKey))
      )
      .first()
    if (!existing) {
      throw new Error('Not following this entity')
    }

    await ctx.db.delete(existing._id)

    return { success: true }
  },
})

/**
 * Check whether the current user is following an entity.
 * Mirrors the Supabase RPC `check_is_following`.
 */
export const isFollowing = query({
  args: {
    followingId: v.string(),
    targetType: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      return { isFollowing: false }
    }

    const followerId = await resolveFollowerKey(ctx, userId as string)
    if (!followerId) {
      return { isFollowing: false }
    }

    const followingKey = await resolveEntityKey(ctx, args.targetType, args.followingId)
    if (!followingKey) {
      return { isFollowing: false }
    }

    const existing = await ctx.db
      .query('follows')
      .filter(
        q => q.and(q.eq(q.field('followerId'), followerId), q.eq(q.field('followingId'), followingKey))
      )
      .first()

    return { isFollowing: !!existing }
  },
})
