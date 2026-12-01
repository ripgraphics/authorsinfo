import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { api, components as c } from '../_generated/api'

/**
 * Import books by entity (author or publisher) — mirrors `importBooksByEntity` server action.
 * Takes already-fetched book data (from fetchBookDetailsFromISBNdb action), resolves/creates
 * authors and publishers, then inserts books via createBook mutation.
 */
export const importBooksByEntity = mutation({
  args: {
    entityType: v.string(), // 'author' | 'publisher'
    entityName: v.string(),
    books: v.array(v.any()), // Already-fetched book data from ISBNdb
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

    const result = { added: 0, duplicates: 0, errors: 0, errorDetails: [] as string[] }

    // Check for duplicates — query existing books by ISBN
    const existingIsbns = new Set<string>()
    const isbns = args.books
      .map((b: any) => b.isbn13 || b.isbn)
      .filter(Boolean)
    if (isbns.length > 0) {
      const allBooks = await ctx.db.query('books').collect()
      for (const b of allBooks) {
        if ((b as { isbn13?: string }).isbn13 && isbns.includes((b as { isbn13?: string }).isbn13 as string)) {
          existingIsbns.add((b as { isbn13?: string }).isbn13 as string)
        }
      }
    }

    const newBooks = args.books.filter(
      (book: any) => !existingIsbns.has(book.isbn13 || book.isbn)
    )
    result.duplicates = existingIsbns.size

    if (newBooks.length === 0) {
      return result
    }

    // Resolve/create authors and publishers
    const authorMap = new Map<string, string>() // name -> authorId
    const publisherMap = new Map<string, string>() // name -> publisherId

    const uniqueAuthorNames = Array.from(
      new Set(newBooks.flatMap((book: any) => book.authors || []).filter(Boolean))
    )
    const uniquePublisherNames = Array.from(
      new Set(newBooks.map((book: any) => book.publisher).filter(Boolean))
    )

    // Resolve/create authors
    for (const name of uniqueAuthorNames) {
      let author = await ctx.db
        .query('authors')
        .filter(q => q.eq(q.field('name'), name))
        .first()
      let authorId: string
      if (!author) {
        authorId = await ctx.db.insert('authors', {
          name,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        })
      } else {
        authorId = (author as { _id: string })._id
      }
      authorMap.set(name, authorId)
    }

    // Resolve/create publishers
    for (const name of uniquePublisherNames) {
      let publisher = await ctx.db
        .query('publishers')
        .filter(q => q.eq(q.field('name'), name))
        .first()
      let publisherId: string
      if (!publisher) {
        publisherId = await ctx.db.insert('publishers', {
          name,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        })
      } else {
        publisherId = (publisher as { _id: string })._id
      }
      publisherMap.set(name, publisherId)
    }

    // Insert books via createBook mutation
    for (const book of newBooks) {
      const authorIds = (book.authors || [])
        .map((name: string) => authorMap.get(name))
        .filter(Boolean) as string[]

      const publisherId = args.entityType === 'publisher'
        ? publisherMap.get(book.publisher) ?? undefined
        : undefined

      await ctx.runMutation(api.mutations.books.createBook, {
        title: book.title,
        subtitle: book.subtitle ?? undefined,
        description: book.synopsis ?? undefined,
        isbn13: book.isbn13 ?? undefined,
        isbn10: book.isbn ?? undefined,
        publisherId,
        authorIds,
        publishedAt: book.publish_date ? new Date(book.publish_date).getTime() : undefined,
        pageCount: book.pages ?? undefined,
        language: book.language ?? undefined,
        format: book.binding ?? undefined,
      })
      result.added++
    }

    return result
  },
})
