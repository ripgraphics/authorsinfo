import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Get event by ID — replaces supabase.from('events').eq('id', id).single()
 */
export const getEventById = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // Try multiple possible ID field names
    const allEvents = await ctx.db.query('events').collect()
    return (
      allEvents.find((e: any) => e.id === args.id || e._id === args.id) ?? null
    )
  },
})

/**
 * Get event analytics — replaces supabase.from('event_analytics').select('*').eq('event_id', ...)
 */
export const getEventAnalytics = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('event_analytics' as any).collect()
    return rows
      .filter((r: any) => r.eventId === args.eventId || r.event_id === args.eventId)
      .sort((a: any, b: any) => {
        const aDate = new Date(a.date ?? a.createdAt ?? 0).getTime()
        const bDate = new Date(b.date ?? b.createdAt ?? 0).getTime()
        return bDate - aDate
      })
  },
})

/**
 * Get event comments for moderation
 */
export const getEventComments = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('event_comments' as any).collect()
    return rows
      .filter((r: any) => r.eventId === args.eventId || r.event_id === args.eventId)
      .sort((a: any, b: any) => {
        const aDate = new Date(a.created_at ?? a.createdAt ?? 0).getTime()
        const bDate = new Date(b.created_at ?? b.createdAt ?? 0).getTime()
        return bDate - aDate
      })
  },
})

/**
 * Get event chat messages for moderation
 */
export const getEventChatMessages = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('event_chat_messages' as any).collect()
    return rows
      .filter((r: any) => r.eventId === args.eventId || r.event_id === args.eventId)
      .sort((a: any, b: any) => {
        const aDate = new Date(a.created_at ?? a.createdAt ?? 0).getTime()
        const bDate = new Date(b.created_at ?? b.createdAt ?? 0).getTime()
        return bDate - aDate
      })
  },
})

/**
 * Get event approval log
 */
export const getEventApprovalLog = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('event_approvals' as any).collect()
    return rows
      .filter((r: any) => r.eventId === args.eventId || r.event_id === args.eventId)
      .sort((a: any, b: any) => {
        const aDate = new Date(a.reviewed_at ?? a.reviewedAt ?? 0).getTime()
        const bDate = new Date(b.reviewed_at ?? b.reviewedAt ?? 0).getTime()
        return bDate - aDate
      })
  },
})

/**
 * Get event registrations for an event
 */
export const getEventRegistrations = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    // Use collect and filter since we don't have typed indexes yet
    const allRegistrations = await ctx.db.query('event_registrations').collect()
    return allRegistrations.filter((r: any) => 
      r.eventId === args.eventId || r.event_id === args.eventId
    )
  },
})

/**
 * Get featured events
 */
export const getFeaturedEvents = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = Date.now()
    const limit = args.limit ?? 4
    const allEvents = await ctx.db.query('events').collect()
    return allEvents
      .filter((e: any) => e.status === 'published' && e.visibility === 'public')
      .filter((e: any) => e.featured === true)
      .filter((e: any) => {
        const endDate = e.end_date ?? e.endDate ?? e.endAt
        return endDate ? new Date(endDate).getTime() >= now : true
      })
      .sort((a: any, b: any) => {
        const aDate = a.start_date ?? a.startDate ?? a.startAt
        const bDate = b.start_date ?? b.startDate ?? b.startAt
        return new Date(aDate).getTime() - new Date(bDate).getTime()
      })
      .slice(0, limit)
  },
})

/**
 * Get events by type and date range
 */
export const listEvents = query({
  args: {
    eventType: v.optional(v.string()),
    startDate: v.optional(v.number()),
    endDate: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let events = await ctx.db.query('events').collect()

    if (args.eventType) {
      events = events.filter((e: any) => e.eventType === args.eventType)
    }

    if (args.startDate) {
      events = events.filter((e: any) => (e.startAt ?? 0) >= args.startDate!)
    }

    if (args.endDate) {
      events = events.filter((e: any) => (e.startAt ?? 0) <= args.endDate!)
    }

    const limit = args.limit ?? 20
    return events.slice(0, limit)
  },
})
