import { query } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * List user's shelves — mirrors `GET /api/shelves`.
 */
export const listShelves = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userResults = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.userId), q.eq(q.field('_id'), args.userId)))
      .take(1)
    const user = userResults[0]
    if (!user) return { shelves: [], count: 0 }

    const key = user.supabaseId ?? user._id

    const all = await ctx.db
      .query('custom_shelves' as any)
      .filter(q => q.eq(q.field('user_id'), key))
      .collect()

    const shelves = all.map((s: any) => ({
      id: s._id,
      name: s.name,
      description: s.description,
      icon: s.icon,
      color: s.color,
      isPublic: s.is_public,
      displayOrder: s.display_order,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    })).sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      shelves: shelves.slice(offset, offset + limit),
      count: shelves.length,
    }
  },
})

/**
 * Get shelf details with books — mirrors `GET /api/shelves/:id`.
 */
export const getShelfById = query({
  args: { shelfId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const shelf = await ctx.db.get('custom_shelves' as any, args.shelfId as never)
    if (!shelf) return null

    const shelfBooks = await ctx.db
      .query('shelf_books' as any)
      .filter(q => q.eq(q.field('shelf_id'), args.shelfId))
      .collect()

    const bookIds = shelfBooks.map((sb: any) => sb.book_id)

    const allBooks = await ctx.db.query('books').collect()
    const bookMap = new Map<string, any>()
    for (const b of allBooks) {
      bookMap.set(b._id, b)
      if (b.supabaseId) bookMap.set(b.supabaseId, b)
    }

    const books = shelfBooks
      .map((sb: any) => {
        const b = bookMap.get(sb.book_id)
        if (!b) return null
        return {
          id: b.supabaseId ?? b._id,
          title: b.title,
          author: b.author,
          coverImageUrl: b.coverImageUrl,
          isbn13: b.isbn13,
          displayOrder: sb.display_order,
          readingStatus: sb.reading_status,
          currentPage: sb.current_page,
        }
      })
      .filter(Boolean)
      .sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      shelf: {
        id: shelf._id,
        name: shelf.name,
        description: shelf.description,
        icon: shelf.icon,
        color: shelf.color,
        isPublic: shelf.is_public,
        displayOrder: shelf.display_order,
        userId: shelf.user_id,
      },
      books: books.slice(offset, offset + limit),
      count: books.length,
    }
  },
})
