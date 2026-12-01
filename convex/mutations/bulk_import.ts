import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Bulk import books — mirrors `bulkImportBookObjects` Server Action.
 * Takes already-fetched book objects, checks for duplicates by ISBN,
 * resolves/creates authors and publishers, then inserts books.
 */
export const bulkImportBooks = mutation({
  args: {
    books: v.array(v.any()),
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

    // Extract ISBNs for duplicate checking
    const isbns = args.books
      .map((b: any) => b.isbn13 || b.isbn)
      .filter(Boolean)

    // Check for duplicates
    const existingIsbns = new Set<string>()
    if (isbns.length > 0) {
      const allBooks = await ctx.db.query('books').collect()
      for (const b of allBooks) {
        const isbn13 = (b as { isbn13?: string }).isbn13
        const isbn10 = (b as { isbn10?: string }).isbn10
        if (isbn13 && isbns.includes(isbn13)) existingIsbns.add(isbn13)
        if (isbn10 && isbns.includes(isbn10)) existingIsbns.add(isbn10)
      }
    }

    result.duplicates = existingIsbns.size

    const newBooks = args.books.filter(
      (book: any) => !existingIsbns.has(book.isbn13 || book.isbn || '')
    )

    if (newBooks.length === 0) {
      return result
    }

    // Resolve/create authors and publishers
    const authorMap = new Map<string, string>()
    const publisherMap = new Map<string, string>()

    const uniqueAuthorNames = Array.from(
      new Set(newBooks.flatMap((book: any) => book.authors || []).filter(Boolean))
    )
    const uniquePublisherNames = Array.from(
      new Set(newBooks.map((book: any) => book.publisher).filter(Boolean))
    )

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

    // Insert books directly
    const now = Date.now()
    for (const book of newBooks) {
      try {
        const authorIds = (book.authors || [])
          .map((name: string) => authorMap.get(name))
          .filter(Boolean) as string[]

        const publisherId = publisherMap.get(book.publisher) ?? undefined

        const bookId = await ctx.db.insert('books', {
          title: book.title,
          subtitle: book.subtitle ?? null,
          description: book.synopsis ?? null,
          isbn13: book.isbn13 ?? null,
          isbn10: book.isbn ?? null,
          publisherId,
          publishedAt: book.publish_date ? new Date(book.publish_date).getTime() : null,
          pageCount: book.pages ?? null,
          language: book.language ?? null,
          format: book.binding ?? null,
          createdAt: now,
          updatedAt: now,
        })

        // Create book-author relationships
        if (authorIds.length > 0) {
          for (const authorId of authorIds) {
            await ctx.db.insert('book_authors', {
              bookId: bookId as unknown as string,
              authorId,
              role: 'author',
              order: 0,
              createdAt: now,
            })
          }
        }

        result.added++
      } catch (e) {
        result.errors++
        result.errorDetails.push(String(e))
      }
    }

    return result
  },
})

/**
 * Add a single book — mirrors `addBookFromISBNDB` Server Action.
 */
export const addBook = mutation({
  args: {
    title: v.string(),
    isbn: v.optional(v.string()),
    isbn13: v.optional(v.string()),
    authors: v.optional(v.array(v.string())),
    publisher: v.optional(v.string()),
    publishDate: v.optional(v.string()),
    image: v.optional(v.string()),
    synopsis: v.optional(v.string()),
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

    // Check if book already exists by ISBN
    if (args.isbn) {
      const existing = await ctx.db
        .query('books')
        .filter(q => q.eq(q.field('isbn10'), args.isbn))
        .first()
      if (existing) {
        return { success: true, bookId: existing._id as unknown as string }
      }
    }
    if (args.isbn13) {
      const existing = await ctx.db
        .query('books')
        .filter(q => q.eq(q.field('isbn13'), args.isbn13))
        .first()
      if (existing) {
        return { success: true, bookId: existing._id as unknown as string }
      }
    }

    // Resolve/create authors
    const authorIds: string[] = []
    if (args.authors && args.authors.length > 0) {
      for (const name of args.authors) {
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
        authorIds.push(authorId)
      }
    }

    // Resolve/create publisher
    let publisherId: string | undefined
    if (args.publisher) {
      let publisher = await ctx.db
        .query('publishers')
        .filter(q => q.eq(q.field('name'), args.publisher))
        .first()
      if (!publisher) {
        publisherId = await ctx.db.insert('publishers', {
          name: args.publisher,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        })
      } else {
        publisherId = (publisher as { _id: string })._id
      }
    }

    const now = Date.now()

    const bookId = await ctx.db.insert('books', {
      title: args.title,
      description: args.synopsis ?? null,
      isbn13: args.isbn13 ?? null,
      isbn10: args.isbn ?? null,
      publisherId,
      publishedAt: args.publishDate ? new Date(args.publishDate).getTime() : null,
      createdAt: now,
      updatedAt: now,
    })

    // Create book-author relationships
    if (authorIds.length > 0) {
      for (const authorId of authorIds) {
        await ctx.db.insert('book_authors', {
          bookId: bookId as unknown as string,
          authorId,
          role: 'author',
          order: 0,
          createdAt: now,
        })
      }
    }

    return { success: true, bookId: bookId as unknown as string }
  },
})
