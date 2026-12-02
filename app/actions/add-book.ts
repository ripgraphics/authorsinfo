'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import type { Book } from '@/types/database'
import { cleanSynopsis } from '@/utils/textUtils'

export async function addBookFromISBNDB(bookData: {
  title: string
  isbn?: string
  isbn13?: string
  authors?: string[]
  publisher?: string
  publish_date?: string
  image?: string
  synopsis?: string
}): Promise<{ success: boolean; bookId?: string; error?: string }> {
  if (!bookData || !bookData.title) {
    return { success: false, error: 'Invalid book data provided' }
  }
  try {
    const { extractISBNs } = await import('@/utils/isbnUtils')
    const { isbn10, isbn13 } = extractISBNs({
      isbn: bookData.isbn,
      isbn13: bookData.isbn13,
    })

    const result = await fetchMutation(api.mutations.bulk_import.addBook, {
      title: bookData.title,
      isbn: isbn10 ?? undefined,
      isbn13: isbn13 ?? undefined,
      authors: bookData.authors,
      publisher: bookData.publisher,
      publishDate: bookData.publish_date,
      image: bookData.image,
      synopsis: bookData.synopsis ? cleanSynopsis(bookData.synopsis) : undefined,
    })

    return { success: true, bookId: result.bookId }
  } catch (error) {
    console.error('Error adding book from ISBNDB:', error)
    return { success: false, error: error instanceof Error ? error.message : 'An unexpected error occurred' }
  }
}
