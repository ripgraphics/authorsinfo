import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Get a single publisher by ID
 */
export const getPublisher = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const publishers = await ctx.db.query('publishers').collect()
    return publishers.find((p: any) => p.supabaseId === args.id || p._id === args.id) ?? null
  },
})

/**
 * List all publishers (optionally searched / sorted / paginated)
 */
export const listPublishers = query({
  args: {
    search: v.optional(v.string()),
    sortBy: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let publishers = await ctx.db.query('publishers').collect()

    if (args.search) {
      const searchLower = args.search.toLowerCase()
      publishers = publishers.filter((p: any) =>
        p.name?.toLowerCase().includes(searchLower),
      )
    }

    // Sort in JavaScript since the publishers rows are v.any() catch-alls
    const sortBy = args.sortBy ?? 'name'
    publishers.sort((a: any, b: any) => {
      const aVal = a[sortBy]
      const bVal = b[sortBy]
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal)
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return aVal - bVal
      }
      return 0
    })

    const limit = args.limit ?? publishers.length
    const offset = args.offset ?? 0
    return publishers.slice(offset, offset + limit)
  },
})
