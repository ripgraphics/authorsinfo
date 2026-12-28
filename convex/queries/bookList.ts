import { query } from '../_generated/server'
import { v } from 'convex/values'
import { enrichBooksWithCovers } from '../shared/bookCovers'

// Types for type-safe returns
interface BookResult {
  _id: string
  _creationTime: number
  supabaseId?: string
  title: string
  subtitle?: string
  description?: string
  isbn13?: string
  isbn10?: string
  publishedAt?: number
  publisherId?: string
  pageCount?: number
  language?: string
  format?: string
  coverImageId?: string
  coverUrl?: string
  price?: number
  currency?: string
  isAvailable?: boolean
  authorId?: string
  featured?: boolean
  createdAt: number
  updatedAt: number
}

/**
 * List books with pagination, search, and filters
 */
export const listBooks = query({
  args: {
    search: v.optional(v.string()),
    language: v.optional(v.string()),
    publisherId: v.optional(v.string()),
    year: v.optional(v.number()),
    sortBy: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let books = await ctx.db.query('books').collect()

    // Apply filters
    if (args.search) {
      const searchLower = args.search.toLowerCase()
      books = books.filter(b =>
        b.title?.toLowerCase().includes(searchLower) ||
        b.subtitle?.toLowerCase().includes(searchLower) ||
        b.isbn13?.includes(args.search!) ||
        b.isbn10?.includes(args.search!)
      )
    }

    if (args.language) {
      books = books.filter(b => b.language === args.language)
    }

    if (args.publisherId) {
      books = books.filter(b => b.publisherId === args.publisherId)
    }

    if (args.year) {
      books = books.filter(b => {
        if (!b.publishedAt) return false
        const year = new Date(b.publishedAt).getFullYear()
        return year === args.year
      })
    }

    // Sort
    const sortBy = args.sortBy ?? 'createdAt'
    books.sort((a, b) => {
          // books is a v.any() catch-all table; index through a record cast.
          const aVal = (a as Record<string, unknown>)[sortBy]
          const bVal = (b as Record<string, unknown>)[sortBy]
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return bVal - aVal
      }
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal)
      }
      return 0
    })

    // Enrich books with cover images via the shared title-based matcher
    const enrichedBooks = await enrichBooksWithCovers(ctx, books)

    // Pagination
    const limit = args.limit ?? 20
    const offset = args.offset ?? 0
    return enrichedBooks.slice(offset, offset + limit)
  },
})

/**
 * Get total count of books (for pagination)
 */
export const getTotalBooksCount = query({
  args: {
    search: v.optional(v.string()),
    language: v.optional(v.string()),
    publisherId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let books = await ctx.db.query('books').collect()
    
    if (args.search) {
      const searchLower = args.search.toLowerCase()
      books = books.filter(b => 
        b.title?.toLowerCase().includes(searchLower) ||
        b.subtitle?.toLowerCase().includes(searchLower)
      )
    }
    if (args.language) {
      books = books.filter(b => b.language === args.language)
    }
    if (args.publisherId) {
      books = books.filter(b => b.publisherId === args.publisherId)
    }
    
    return books.length
  },
})

/**
 * Get unique languages for filter dropdown
 */
export const getUniqueLanguages = query({
  args: {},
  handler: async (ctx, _args) => {
    const books = await ctx.db.query('books').collect()
    const languages = new Set<string>()
    books.forEach(b => {
      if (b.language) languages.add(b.language)
    })
    return Array.from(languages).sort()
  },
})
