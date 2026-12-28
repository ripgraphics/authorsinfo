import { ConvexHttpClient } from 'convex/browser'
import { api } from '../convex/_generated/api'
import type { FunctionReference } from 'convex/server'
import type { ConvexBook, ConvexAuthor, ConvexPublisher, ConvexUser } from './convex-types'

// Server-side Convex client for server actions
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL

if (!convexUrl) {
  throw new Error('Missing NEXT_PUBLIC_CONVEX_URL environment variable')
}

export const convexServer = new ConvexHttpClient(convexUrl)

// Type-safe query wrapper using generated API
export async function convexQuery<T>(
  functionRef: FunctionReference<'query'>,
  args: Record<string, any> = {}
): Promise<T> {
  return await convexServer.query(functionRef, args)
}

// Type-safe mutation wrapper
export async function convexMutation<T>(
  functionRef: FunctionReference<'mutation'>,
  args: Record<string, any> = {}
): Promise<T> {
  return await convexServer.mutation(functionRef, args)
}

// ════════════════════════════════════════════════════════════════
// BOOKS
// ═══════════════════════════════════════════════════════════════

export async function getRecentBooksFromConvex(limit = 6): Promise<ConvexBook[]> {
  // Use bookList.listBooks which enriches books with coverUrl
  const books = await convexQuery<ConvexBook[]>(api.queries.bookList.listBooks, { limit })
  return books || []
}

export async function getBookByIdFromConvex(id: string): Promise<ConvexBook | null> {
  const book = await convexQuery<ConvexBook | null>(api.queries.books.getBook, { id })
  return book
}

export async function getBookDetailsFromConvex(id: string): Promise<any> {
  const book = await convexQuery<any>(api.queries.books.getBookDetails, { id })
  return book
}

// ════════════════════════════════════════════════════════════════
// BOOK IMAGES
// ════════════════════════════════════════════════════════════════

export async function getBookImagesFromConvex(bookId: string): Promise<any[]> {
  const images = await convexQuery<any[]>(api.queries.bookImages.getBookImages, { bookId })
  return images || []
}

// ════════════════════════════════════════════════════════════════
// ENTITY IMAGES (Authors, Publishers, etc.)
// ════════════════════════════════════════════════════════════════

export async function getAuthorImagesFromConvex(authorId: string): Promise<any[]> {
  const images = await convexQuery<any[]>(api.queries.entityImages.getAuthorImages, { authorId })
  return images || []
}

export async function getPublisherImagesFromConvex(publisherId: string): Promise<any[]> {
  const images = await convexQuery<any[]>(api.queries.entityImages.getPublisherImages, { publisherId })
  return images || []
}

// ═══════════════════════════════════════════════════════════════
// AUTHORS
// ══════════════════════════════════════════════════════════════

export async function getRecentAuthorsFromConvex(limit = 6): Promise<ConvexAuthor[]> {
  const authors = await convexQuery<ConvexAuthor[]>(api.queries.authors.listAuthors, { limit })
  return authors || []
}

export async function getAuthorByIdFromConvex(id: string): Promise<ConvexAuthor | null> {
  const author = await convexQuery<ConvexAuthor | null>(api.queries.authors.getAuthor, { id })
  return author
}

// ═════════════════════════════════════════════════════════════
// PUBLISHERS
// ═══════════════════════════════════════════════════════════

export async function getRecentPublishersFromConvex(limit = 6): Promise<ConvexPublisher[]> {
  const publishers = await convexQuery<ConvexPublisher[]>(api.queries.publisherList.listPublishers, {})
  return (publishers || []).slice(0, limit)
}

// ════════════════════════════════════════════════════════════════
// LIST QUERIES (Pagination & Filtering)
// ════════════════════════════════════════════════════════════════

export async function listBooksFromConvex(params: { search?: string; language?: string; publisherId?: string; year?: number; sortBy?: string; limit?: number; offset?: number } = {}): Promise<ConvexBook[]> {
  const books = await convexQuery<ConvexBook[]>(api.queries.bookList.listBooks, params)
  return books || []
}

export async function getTotalBooksCountFromConvex(params: { search?: string; language?: string; publisherId?: string } = {}): Promise<number> {
  const count = await convexQuery<number>(api.queries.bookList.getTotalBooksCount, params)
  return count || 0
}

export async function getUniqueLanguagesFromConvex(): Promise<string[]> {
  const languages = await convexQuery<string[]>(api.queries.bookList.getUniqueLanguages, {})
  return languages || []
}

export async function listAuthorsFromConvex(params: { search?: string; nationality?: string; sortBy?: string; limit?: number; offset?: number } = {}): Promise<ConvexAuthor[]> {
  const authors = await convexQuery<ConvexAuthor[]>(api.queries.authorList.listAuthors, params)
  return authors || []
}

export async function getTotalAuthorsCountFromConvex(params: { search?: string; nationality?: string } = {}): Promise<number> {
  const count = await convexQuery<number>(api.queries.authorList.getTotalAuthorsCount, params)
  return count || 0
}

export async function getUniqueNationalitiesFromConvex(): Promise<string[]> {
  const nationalities = await convexQuery<string[]>(api.queries.authorList.getUniqueNationalities, {})
  return nationalities || []
}

export async function getTotalPublishersCountFromConvex(params: { search?: string } = {}): Promise<number> {
  const count = await convexQuery<number>(api.queries.publisherList.getTotalPublishersCount, params)
  return count || 0
}

export async function listPublishersFromConvex(params: { search?: string; limit?: number; offset?: number } = {}): Promise<ConvexPublisher[]> {
  const publishers = await convexQuery<ConvexPublisher[]>(api.queries.publisherList.listPublishers, params)
  return publishers || []
}

export async function getPublisherByIdFromConvex(id: string): Promise<ConvexPublisher | null> {
  const publisher = await convexQuery<ConvexPublisher | null>(api.queries.publishers.getPublisher, { id })
  return publisher
}

// ════════════════════════════════════════════════════════════════
// DISCUSSIONS
// ════════════════════════════════════════════════════════════════

export async function listDiscussionsFromConvex(params: { search?: string; groupId?: string; bookId?: string; authorId?: string; sortBy?: string; limit?: number; offset?: number } = {}): Promise<any[]> {
  const discussions = await convexQuery<any[]>(api.queries.discussions.listDiscussions, params)
  return discussions || []
}

export async function getTotalDiscussionsCountFromConvex(params: { search?: string; groupId?: string; bookId?: string; authorId?: string } = {}): Promise<number> {
  const count = await convexQuery<number>(api.queries.discussions.getTotalDiscussionsCount, params)
  return count || 0
}

export async function getDiscussionFromConvex(id: string): Promise<any | null> {
  const discussion = await convexQuery<any | null>(api.queries.discussions.getDiscussion, { id })
  return discussion
}

export async function getCommentsByDiscussionFromConvex(discussionId: string): Promise<any[]> {
  const comments = await convexQuery<any[]>(api.queries.discussions.getCommentsByDiscussion, { discussionId })
  return comments || []
}

// ════════════════════════════════════════════════════════════════
// PHOTOS
// ════════════════════════════════════════════════════════════════

export async function listPhotosFromConvex(params: { search?: string; authorId?: string; groupId?: string; sortBy?: string; limit?: number; offset?: number } = {}): Promise<any[]> {
  const photos = await convexQuery<any[]>(api.queries.photos.listPhotos, params)
  return photos || []
}

export async function getTotalPhotosCountFromConvex(params: { search?: string; authorId?: string; groupId?: string } = {}): Promise<number> {
  const count = await convexQuery<number>(api.queries.photos.getTotalPhotosCount, params)
  return count || 0
}

export async function getPhotoFromConvex(id: string): Promise<any | null> {
  const photo = await convexQuery<any | null>(api.queries.photos.getPhoto, { id })
  return photo
}

// ═════════════════════════════════════════════════════════════// BOOK AUTHORS (Cross-references)
// ═══════════════════════════════════════════════════════════════

export async function getAuthorsByBookIdFromConvex(bookId: string): Promise<ConvexAuthor[]> {
  const authors = await convexQuery<ConvexAuthor[]>(api.queries.bookAuthors.getAuthorsByBookId, { bookId })
  return authors || []
}

export async function getBooksByAuthorIdFromConvex(authorId: string, limit = 10): Promise<ConvexBook[]> {
  const books = await convexQuery<ConvexBook[]>(api.queries.bookAuthors.getBooksByAuthorId, { authorId, limit })
  return books || []
}

export async function getBooksCountByAuthorIdFromConvex(authorId: string): Promise<number> {
  const count = await convexQuery<number>(api.queries.books.getBooksCountByAuthorId, { authorId })
  return count || 0
}

export async function getBooksByPublisherIdFromConvex(publisherId: string, limit = 10): Promise<ConvexBook[]> {
  const books = await convexQuery<ConvexBook[]>(api.queries.books.getBooksByPublisherId, { publisherId, limit })
  return books || []
}

export async function getBooksCountByPublisherIdFromConvex(publisherId: string): Promise<number> {
  const count = await convexQuery<number>(api.queries.books.getBooksCountByPublisherId, { publisherId })
  return count || 0
}

export async function getAuthorsByPublisherIdFromConvex(publisherId: string): Promise<ConvexAuthor[]> {
  const authors = await convexQuery<ConvexAuthor[]>(api.queries.books.getAuthorsByPublisherId, { publisherId })
  return authors || []
}

export async function getPublisherAuthorCountFromConvex(publisherId: string): Promise<number> {
  const count = await convexQuery<number>(api.queries.books.getPublisherAuthorCount, { publisherId })
  return count || 0
}

// ════════════════════════════════════════════════════════════════// USERS
// ════════════════════════════════════════════════════════════

export async function getUserByIdFromConvex(id: string): Promise<ConvexUser | null> {
  const user = await convexQuery<ConvexUser | null>(api.queries.users.getUser, { id })
  return user
}

export async function getUserStatsFromConvex(userId: string): Promise<any> {
  const stats = await convexQuery<any>(api.queries.users.getUserStats, { userId })
  return stats
}

// ══════════════════════════════════════════════════════════════
// FOLLOWS
// ═════════════════════════════════════════════════════════════

export async function getFollowersFromConvex(entityId: string, entityType: string): Promise<any[]> {
  const followers = await convexQuery<any[]>(api.queries.follows.getFollowers, { entityId, entityType })
  return followers || []
}

export async function getFollowersCountFromConvex(entityId: string): Promise<number> {
  const count = await convexQuery<number>(api.queries.follows.getFollowersCount, { entityId })
  return count || 0
}

// ══════════════════════════════════════════════════════════════
// GROUPS
// ═════════════════════════════════════════════════════════════

export async function getGroupByIdFromConvex(id: string): Promise<any> {
  const group = await convexQuery<any>(api.queries.groups.getGroup, { id })
  return group
}

export async function getGroupMembersFromConvex(groupId: string): Promise<any[]> {
  const members = await convexQuery<any[]>(api.queries.groups.getGroupMembers, { groupId })
  return members || []
}

// ══════════════════════════════════════════════════════════════
// REVIEWS
// ═════════════════════════════════════════════════════════════

export async function getReviewsByBookFromConvex(bookId: string): Promise<any[]> {
  const reviews = await convexQuery<any[]>(api.queries.reviews.getReviewsByBook, { bookId })
  return reviews || []
}

// ══════════════════════════════════════════════════════════════
// ENTITY TYPES (legacy Supabase → Convex)
// ══════════════════════════════════════════════════════════════

export async function getEntityTypeIdFromConvex(entityTypeName: string): Promise<string | null> {
  const id = await convexQuery<string | null>(api.queries.entity_types.getEntityTypeId, {
    entityTypeName,
  })
  return id ?? null
}

// ══════════════════════════════════════════════════════════════
// USERS BY PERMALINK
// ══════════════════════════════════════════════════════════════

export async function getUserByPermalinkOrIdFromConvex(id: string): Promise<any | null> {
  const user = await convexQuery<any | null>(api.queries.users_by_permalink.getUserByPermalinkOrId, {
    id,
  })
  return user
}
// Re-export transforms from the shared transforms module so consumers like
// app/actions/data.ts and page-level actions keep importing them unchanged.
export {
  transformConvexBookToSupabase,
  transformConvexAuthorToSupabase,
  transformConvexPublisherToSupabase,
} from './convex-transforms'
