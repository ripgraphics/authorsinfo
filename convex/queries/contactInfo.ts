import { query } from '../_generated/server'
import { v } from 'convex/values'

export const getContactInfo = query({
  args: {
    entityType: v.string(),
    entityId: v.string(),
  },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('contact_info').filter((q) => q.eq(q.field('entity_type'), args.entityType)).filter((q) => q.eq(q.field('entity_id'), args.entityId)).take(1)
    return rows?.[0] ?? null
  },
})