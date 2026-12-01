import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Get user reading progress for a book — mirrors `getUserReadingProgress` server action.
 */
export const getUserReadingProgress = mutation({
  args: {
    bookId: v.string(),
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

    const progress = await ctx.db
      .query('reading_progress')
      .filter(q => q.and(q.eq(q.field('bookId'), args.bookId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    return { progress: progress ?? null }
  },
})

/**
 * Update reading progress — mirrors `updateReadingProgress` server action.
 */
export const updateReadingProgress = mutation({
  args: {
    bookId: v.string(),
    status: v.optional(v.string()),
    currentPage: v.optional(v.number()),
    notes: v.optional(v.string()),
    privacyLevel: v.optional(v.string()),
    allowFriends: v.optional(v.boolean()),
    allowFollowers: v.optional(v.boolean()),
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

    const existing = await ctx.db
      .query('reading_progress')
      .filter(q => q.and(q.eq(q.field('bookId'), args.bookId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    const now = new Date().toISOString()
    const updateData: Record<string, any> = { updatedAt: now }

    if (args.status !== undefined) updateData.status = args.status
    if (args.currentPage !== undefined) updateData.currentPage = args.currentPage
    if (args.notes !== undefined) updateData.notes = args.notes
    if (args.privacyLevel !== undefined) updateData.privacyLevel = args.privacyLevel
    if (args.allowFriends !== undefined) updateData.allowFriends = args.allowFriends
    if (args.allowFollowers !== undefined) updateData.allowFollowers = args.allowFollowers

    if (args.currentPage !== undefined && args.currentPage > 0 && args.bookId) {
      const book = await ctx.db.get('books', args.bookId as never)
      if (book && (book as any).pages && (book as any).pages > 0) {
        updateData.progressPercent = Math.round((args.currentPage / (book as any).pages) * 100)
      }
    }

    if (args.status === 'in_progress' && !existing) {
      updateData.startedAt = now
    } else if (args.status === 'completed') {
      updateData.completedAt = now
    }

    let result
    if (existing) {
      result = await ctx.db.patch(existing._id, updateData)
    } else {
      result = await ctx.db.insert('reading_progress', {
        bookId: args.bookId,
        userId: supabaseUserId,
        status: args.status ?? 'not_started',
        currentPage: args.currentPage ?? 0,
        notes: args.notes ?? null,
        privacyLevel: args.privacyLevel ?? 'private',
        allowFriends: args.allowFriends ?? false,
        allowFollowers: args.allowFollowers ?? false,
        createdAt: now,
        updatedAt: now,
        ...updateData,
      })
    }

    return { success: true, progress: result }
  },
})

/**
 * Delete reading progress — mirrors `deleteReadingProgress` server action.
 */
export const deleteReadingProgress = mutation({
  args: {
    bookId: v.string(),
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

    const existing = await ctx.db
      .query('reading_progress')
      .filter(q => q.and(q.eq(q.field('bookId'), args.bookId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
    }

    return { success: true }
  },
})
