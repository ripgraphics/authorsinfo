'use server'

import {
  getRecentBooksFromConvex,
  getRecentAuthorsFromConvex,
  getRecentPublishersFromConvex,
  listBooksFromConvex,
  getTotalBooksCountFromConvex,
  getUniqueLanguagesFromConvex,
  listAuthorsFromConvex,
  getTotalAuthorsCountFromConvex,
  getUniqueNationalitiesFromConvex,
  listPublishersFromConvex,
  getTotalPublishersCountFromConvex,
  listDiscussionsFromConvex,
  getTotalDiscussionsCountFromConvex,
  getDiscussionFromConvex,
  getCommentsByDiscussionFromConvex,
  listPhotosFromConvex,
  getTotalPhotosCountFromConvex,
  getPhotoFromConvex,
  transformConvexBookToSupabase,
  transformConvexAuthorToSupabase,
  transformConvexPublisherToSupabase
} from '@/lib/convex-server'
import type {
  Author,
  Book,
  Publisher,
} from '@/types/database'

// Books - Convex version
export async function getRecentBooks(limit = 10, offset = 0): Promise<Book[]> {
  const books = await getRecentBooksFromConvex(limit + offset)
  const paginated = books.slice(offset, offset + limit)
  return paginated.map(transformConvexBookToSupabase) as Book[]
}

// Authors - Convex version
export async function getRecentAuthors(limit = 10, offset = 0): Promise<Author[]> {
  const authors = await getRecentAuthorsFromConvex(limit + offset)
  const paginated = authors.slice(offset, offset + limit)
  return paginated.map(transformConvexAuthorToSupabase) as Author[]
}

export async function getAuthorById(id: string): Promise<Author | null> {
  const { getAuthorByIdFromConvex, transformConvexAuthorToSupabase } = await import('@/lib/convex-server')
  const author = await getAuthorByIdFromConvex(id)
  if (!author) return null
  return transformConvexAuthorToSupabase(author) as Author
}

// Publishers - Convex version
export async function getRecentPublishers(limit = 10, offset = 0): Promise<Publisher[]> {
  const publishers = await getRecentPublishersFromConvex(limit + offset)
  const paginated = publishers.slice(offset, offset + limit)
  return paginated.map(transformConvexPublisherToSupabase) as Publisher[]
}

export async function getTotalPublishersCount(params: { search?: string } = {}): Promise<number> {
  return await getTotalPublishersCountFromConvex(params)
}

export async function getPublisherById(id: string): Promise<Publisher | null> {
  const { getPublisherByIdFromConvex, transformConvexPublisherToSupabase } = await import('@/lib/convex-server')
  const publisher = await getPublisherByIdFromConvex(id)
  if (!publisher) return null
  return transformConvexPublisherToSupabase(publisher) as Publisher
}

// ════════════════════════════════════════════════════════════════
// ADDITIONAL CONVEX FUNCTIONS
// ════════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════════
// BOOK LIST QUERIES (Pagination & Filtering)
// ════════════════════════════════════════════════════════════════

export async function getBooks(
  params: { search?: string; language?: string; publisherId?: string; year?: number; sortBy?: string; limit?: number; offset?: number } = {}
): Promise<Book[]> {
  const books = await listBooksFromConvex(params)
  return books.map(transformConvexBookToSupabase) as Book[]
}

export async function getTotalBooksCount(params: { search?: string; language?: string; publisherId?: string } = {}): Promise<number> {
  return await getTotalBooksCountFromConvex(params)
}

export async function getUniqueLanguages(): Promise<string[]> {
  return await getUniqueLanguagesFromConvex()
}

// ════════════════════════════════════════════════════════════════
// AUTHOR LIST QUERIES
// ════════════════════════════════════════════════════════════════

export async function getAuthors(
  params: { search?: string; nationality?: string; sortBy?: string; limit?: number; offset?: number } = {}
): Promise<Author[]> {
  const authors = await listAuthorsFromConvex(params)
  return authors.map(transformConvexAuthorToSupabase) as Author[]
}

export async function getTotalAuthorsCount(params: { search?: string; nationality?: string } = {}): Promise<number> {
  return await getTotalAuthorsCountFromConvex(params)
}

export async function getUniqueNationalities(): Promise<string[]> {
  return await getUniqueNationalitiesFromConvex()
}

// ════════════════════════════════════════════════════════════════
// PUBLISHER LIST QUERIES
// ════════════════════════════════════════════════════════════════

export async function getListPublishers(
  params: { search?: string; sortBy?: string; limit?: number; offset?: number } = {}
): Promise<Publisher[]> {
  const publishers = await listPublishersFromConvex(params)
  return publishers.map(transformConvexPublisherToSupabase) as Publisher[]
}

// Authors by Book
export async function getAuthorsByBookId(bookId: string): Promise<Author[]> {
  const { getAuthorsByBookIdFromConvex, transformConvexAuthorToSupabase } = await import('@/lib/convex-server')
  const authors = await getAuthorsByBookIdFromConvex(bookId)
  return authors.map(transformConvexAuthorToSupabase) as Author[]
}

// Books by Author
export async function getBooksByAuthorId(authorId: string, limit = 10): Promise<Book[]> {
  const { getBooksByAuthorIdFromConvex, transformConvexBookToSupabase } = await import('@/lib/convex-server')
  const books = await getBooksByAuthorIdFromConvex(authorId, limit)
  return books.map(transformConvexBookToSupabase) as Book[]
}

export async function getBooksCountByAuthorId(authorId: string): Promise<number> {
  const { getBooksCountByAuthorIdFromConvex } = await import('@/lib/convex-server')
  return await getBooksCountByAuthorIdFromConvex(authorId)
}

// Books by Publisher
export async function getBooksByPublisherId(publisherId: string, limit = 10): Promise<Book[]> {
  const { getBooksByPublisherIdFromConvex, transformConvexBookToSupabase } = await import('@/lib/convex-server')
  const books = await getBooksByPublisherIdFromConvex(publisherId, limit)
  return books.map(transformConvexBookToSupabase) as Book[]
}

export async function getBooksCountByPublisherId(publisherId: string): Promise<number> {
  const { getBooksCountByPublisherIdFromConvex } = await import('@/lib/convex-server')
  return await getBooksCountByPublisherIdFromConvex(publisherId)
}

// Authors by Publisher
export async function getAuthorsByPublisherId(publisherId: string): Promise<Author[]> {
  const { getAuthorsByPublisherIdFromConvex, transformConvexAuthorToSupabase } = await import('@/lib/convex-server')
  const authors = await getAuthorsByPublisherIdFromConvex(publisherId)
  return authors.map(transformConvexAuthorToSupabase) as Author[]
}

export async function getPublisherAuthorCount(publisherId: string): Promise<number> {
  const { getPublisherAuthorCountFromConvex } = await import('@/lib/convex-server')
  return await getPublisherAuthorCountFromConvex(publisherId)
}

// ════════════════════════════════════════════════════════════════
// DISCUSSIONS
// ════════════════════════════════════════════════════════════════

export async function getDiscussions(
  params: { search?: string; groupId?: string; bookId?: string; authorId?: string; sortBy?: string; limit?: number; offset?: number } = {}
): Promise<any[]> {
  const discussions = await listDiscussionsFromConvex(params)
  return discussions
}

export async function getTotalDiscussionsCount(params: { search?: string; groupId?: string; bookId?: string; authorId?: string } = {}): Promise<number> {
  return await getTotalDiscussionsCountFromConvex(params)
}

export async function getDiscussionById(id: string): Promise<any | null> {
  const { getDiscussionFromConvex } = await import('@/lib/convex-server')
  return await getDiscussionFromConvex(id)
}

export async function getCommentsByDiscussion(discussionId: string): Promise<any[]> {
  const { getCommentsByDiscussionFromConvex } = await import('@/lib/convex-server')
  return await getCommentsByDiscussionFromConvex(discussionId)
}

// ════════════════════════════════════════════════════════════════
// PHOTOS
// ════════════════════════════════════════════════════════════════

export async function getPhotos(
  params: { search?: string; authorId?: string; groupId?: string; sortBy?: string; limit?: number; offset?: number } = {}
): Promise<any[]> {
  const photos = await listPhotosFromConvex(params)
  return photos
}

export async function getTotalPhotosCount(params: { search?: string; authorId?: string; groupId?: string } = {}): Promise<number> {
  return await getTotalPhotosCountFromConvex(params)
}

export async function getPhotoById(id: string): Promise<any | null> {
  const { getPhotoFromConvex } = await import('@/lib/convex-server')
  return await getPhotoFromConvex(id)
}
