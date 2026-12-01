"use node"

import { action } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Fetch book details from ISBNdb API — Convex action (can make external requests).
 * The client calls this to get book data, then passes it to importBooksByEntity mutation.
 */
export const fetchIsbndbBookDetails = action({
  args: {
    isbns: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const isbndbApiKey = process.env.ISBNDB_API_KEY
    if (!isbndbApiKey) {
      throw new Error('ISBNDB_API_KEY not configured')
    }

    const books: any[] = []
    for (const isbn of args.isbns) {
      try {
        const response = await fetch(`https://api2.isbndb.com/book/${isbn}`, {
          headers: { Authorization: isbndbApiKey },
        })
        if (response.ok) {
          const data = await response.json()
          books.push(data.book || data)
        }
      } catch (error) {
        console.error(`Error fetching ISBN ${isbn}:`, error)
      }
    }
    return books
  },
})
