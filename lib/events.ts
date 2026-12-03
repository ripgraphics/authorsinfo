import { convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import type { Event } from '@/types/database'

const NOT_MIGRATED = 'Not yet migrated to Convex.'

// Get all public published events with pagination — not implemented in Convex; returns empty
export async function getPublicEvents(
  _page = 1,
  _limit = 10,
  _search = '',
  _categoryId = '',
  _startDate = '',
  _endDate = ''
): Promise<{ data: Event[]; count: number }> {
  void [_search, _categoryId, _startDate, _endDate]
  return { data: [], count: 0 }
}

// Get a single event by ID or slug — not implemented in Convex; returns null
export async function getEventById(_eventId: string, _includeDetails = true): Promise<Event | null> {
  void _includeDetails
  console.warn('[events]', NOT_MIGRATED)
  return null
}

// Get featured events
export async function getFeaturedEvents(limit = 4) {
  try {
    const { fetchQuery } = await import('convex/nextjs')
    const { api } = await import('@/convex/_generated/api')
    const events = await fetchQuery(api.queries.events.getFeaturedEvents, { limit })
    return events || []
  } catch (error) {
    console.error('Error fetching featured events:', error)
    return []
  }
}

// Get upcoming events for an author — not implemented in Convex
export async function getAuthorEvents(_authorId: string, _limit = 5): Promise<Event[]> {
  void _limit
  return []
}

// Get upcoming events for a book — not implemented in Convex
export async function getBookEvents(_bookId: string, _limit = 5): Promise<Event[]> {
  void _limit
  return []
}

// Register user for an event — not implemented in Convex
export async function registerForEvent(
  _eventId: string,
  _userId: string,
  _ticketTypeId?: string,
  _additionalData?: any
) {
  throw new Error(NOT_MIGRATED);
}

// Get all categories — not implemented in Convex; returns empty typed array
export async function getEventCategories(): Promise<any[]> {
  return []
}

// Track event view — not implemented in Convex (fire-and-forget)
export async function trackEventView(_eventId: string, _userId?: string) {
  void _eventId
  void _userId
}
