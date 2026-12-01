import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Create a new publisher
 */
export const createPublisher = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    website: v.optional(v.string()),
    country: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    return ctx.db.insert('publishers', {
      ...args,
      createdAt: now,
      updatedAt: now,
    })
  },
})

/**
 * Update an existing publisher
 */
export const updatePublisher = mutation({
  args: {
    id: v.string(),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    website: v.optional(v.string()),
    country: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args
    return ctx.db.patch(id as never, updates)
  },
})
