import { getPublisherByIdFromConvex, getBooksByPublisherIdFromConvex } from '@/lib/convex-server'
import { Database } from '@/types/database'

export type Publisher = Database['public']['Tables']['publishers']['Row'] & {
  cover_image?: {
    id: string | number
    url: string
    alt_text: string
  }
  publisher_image?: {
    id: string | number
    url: string
    alt_text: string
  }
  country_details?: {
    id: string | number
    name: string
    code: string
  }
}

export async function getPublisher(id: string): Promise<Publisher | null> {
  try {
    const publisher = await getPublisherByIdFromConvex(id)
    if (!publisher) return null
    return publisher as Publisher
  } catch (error) {
    console.error('Unexpected error fetching publisher:', error)
    return null
  }
}

export async function getPublisherBooks(publisherId: string, page = 1, limit = 10) {
  try {
    const books = await getBooksByPublisherIdFromConvex(publisherId, limit)
    // Normalize count: Convex returns raw array, compute count here
    const totalCount = books.length > limit ? limit + 1 : books.length // heuristic
    return { books, count: totalCount }
  } catch (error) {
    console.error('Unexpected error fetching publisher books:', error)
    return { books: [], count: 0 }
  }
}
