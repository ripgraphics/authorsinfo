import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Create a new custom shelf — mirrors `POST /api/shelves`.
 */
export const createShelf = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    isPublic: v.optional(v.boolean()),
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

    if (!args.name || args.name.trim().length === 0) {
      throw new Error('Shelf name is required')
    }
    if (args.name.length > 100) {
      throw new Error('Shelf name must be 100 characters or less')
    }

    // Get next display order
    const allShelves = await ctx.db
      .query('custom_shelves' as any)
      .filter(q => q.eq(q.field('user_id'), supabaseUserId))
      .collect()
    const maxOrder = allShelves.reduce(
      (max, s) => Math.max(max, (s as { display_order?: number }).display_order ?? -1),
      -1
    )
    const nextOrder = maxOrder + 1

    const now = new Date().toISOString()

    const shelfId = await ctx.db.insert('custom_shelves' as any, {
      user_id: supabaseUserId,
      name: args.name.trim(),
      description: args.description?.trim() ?? null,
      icon: args.icon ?? null,
      color: args.color ?? 'hsl(var(--chart-1))',
      is_public: args.isPublic !== undefined ? args.isPublic : true,
      display_order: nextOrder,
      created_at: now,
      updated_at: now,
    })

    return { success: true, shelf: { id: shelfId as unknown as string } }
  },
})

/**
 * Update shelf metadata — mirrors `PATCH /api/shelves/:id`.
 */
export const updateShelf = mutation({
  args: {
    shelfId: v.string(),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    isPublic: v.optional(v.boolean()),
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

    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf || (shelf as { user_id?: string }).user_id !== supabaseUserId) {
      throw new Error('Shelf not found')
    }

    const updateData: Record<string, any> = {}
    if (args.name !== undefined) updateData.name = args.name.trim()
    if (args.description !== undefined) updateData.description = args.description
    if (args.icon !== undefined) updateData.icon = args.icon
    if (args.color !== undefined) updateData.color = args.color
    if (args.isPublic !== undefined) updateData.is_public = args.isPublic
    updateData.updated_at = new Date().toISOString()

    await ctx.db.patch(args.shelfId as never, updateData)

    return { success: true }
  },
})

/**
 * Delete a shelf — mirrors `DELETE /api/shelves/:id`.
 */
export const deleteShelf = mutation({
  args: {
    shelfId: v.string(),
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

    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf || (shelf as { user_id?: string }).user_id !== supabaseUserId) {
      throw new Error('Shelf not found')
    }

    // Remove all shelf books first
    const shelfBooks = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.eq(q.field('shelf_id'), args.shelfId))
      .collect()
    for (const sb of shelfBooks) {
      await ctx.db.delete(sb._id)
    }

    await ctx.db.delete(args.shelfId as never)

    return { success: true }
  },
})

/**
 * Add a book to a shelf — mirrors `POST /api/shelves/:id/books`.
 */
export const addBookToShelf = mutation({
  args: {
    shelfId: v.string(),
    bookId: v.string(),
    displayOrder: v.optional(v.number()),
    readingStatus: v.optional(v.string()),
    currentPage: v.optional(v.number()),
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

    // Verify shelf ownership
    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf || (shelf as { user_id?: string }).user_id !== supabaseUserId) {
      throw new Error('Shelf not found')
    }

    // Check if book already on shelf
    const existing = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.and(q.eq(q.field('shelf_id'), args.shelfId), q.eq(q.field('book_id'), args.bookId)))
      .first()
    if (existing) {
      throw new Error('Book already on shelf')
    }

    // Get next display order
    const allBooks = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.eq(q.field('shelf_id'), args.shelfId))
      .collect()
    const maxOrder = allBooks.reduce(
      (max, sb) => Math.max(max, (sb as { display_order?: number }).display_order ?? -1),
      -1
    )
    const nextOrder = args.displayOrder ?? maxOrder + 1

    const now = new Date().toISOString()

    await ctx.db.insert('shelf_books' as any, {
      shelf_id: args.shelfId,
      book_id: args.bookId,
      display_order: nextOrder,
      reading_status: args.readingStatus ?? null,
      current_page: args.currentPage ?? null,
      added_at: now,
    })

    return { success: true }
  },
})

/**
 * Remove a book from a shelf — mirrors `DELETE /api/shelves/:id/books/:bookId`.
 */
export const removeBookFromShelf = mutation({
  args: {
    shelfId: v.string(),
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

    // Verify shelf ownership
    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf || (shelf as { user_id?: string }).user_id !== supabaseUserId) {
      throw new Error('Shelf not found')
    }

    const shelfBook = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.and(q.eq(q.field('shelf_id'), args.shelfId), q.eq(q.field('book_id'), args.bookId)))
      .first()
    if (!shelfBook) {
      throw new Error('Book not on shelf')
    }

    await ctx.db.delete(shelfBook._id)

    return { success: true }
  },
})

/**
 * Update book position in shelf — mirrors `PATCH /api/shelves/:id/books/:bookId`.
 */
export const updateBookPosition = mutation({
  args: {
    shelfId: v.string(),
    bookId: v.string(),
    displayOrder: v.number(),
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

    // Verify shelf ownership
    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf || (shelf as { user_id?: string }).user_id !== supabaseUserId) {
      throw new Error('Shelf not found')
    }

    const shelfBook = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.and(q.eq(q.field('shelf_id'), args.shelfId), q.eq(q.field('book_id'), args.bookId)))
      .first()
    if (!shelfBook) {
      throw new Error('Book not on shelf')
    }

    await ctx.db.patch(shelfBook._id, {
      display_order: args.displayOrder,
    })

    return { success: true }
  },
})
