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

/**
 * Update publisher's primary image ID.
 * Replaces supabase.from('publishers').update({publisher_image_id}).eq('id', ...)
 */
export const setPublisherImageId = mutation({
  args: { publisherId: v.string(), imageId: v.string() },
  handler: async (ctx, args) => {
    const pub = await ctx.db
      .query('publishers')
      .filter(q => q.eq(q.field('id'), args.publisherId))
      .first()

    if (!pub) return null

    await ctx.db.patch(pub._id, { publisher_image_id: args.imageId } as any)
    return { success: true, pub }
  },
})

/**
 * Generic patch for a publisher by supabaseId or convex _id.
 * Mirrors PATCH /api/publishers/[id].
 */
export const patchPublisher = mutation({
  args: {
    id: v.string(),
    fields: v.record(v.string(), v.any()),
  },
  handler: async (ctx, args) => {
    const publishers = await ctx.db.query('publishers').collect()
    const publisher = publishers.find((p: any) => p.id === args.id || p._id === args.id)
    if (!publisher) throw new Error('Publisher not found')
    await ctx.db.patch(publisher._id, { ...args.fields, updatedAt: Date.now() })
    return { success: true }
  },
})
