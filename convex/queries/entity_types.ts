import { query } from '../_generated/server'
import { v } from 'convex/values'

// Cache for entity type lookups (Convex actions can share via a global)
const entityTypeCache = new Map<string, string>()

/**
 * Get entity_types.id (UUID) from entity type name
 */
export const getEntityTypeId = query({
  args: { entityTypeName: v.string() },
  handler: async (ctx, args) => {
    const normalizedName = args.entityTypeName.toLowerCase()
      .replace('book', 'Book Post')
      .replace('activity', 'Post')

    // Check local cache first
    if (entityTypeCache.has(normalizedName)) {
      return entityTypeCache.get(normalizedName) ?? null
    }

    // If it's already a UUID, validate it exists
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (uuidRegex.test(args.entityTypeName)) {
      const rows = await ctx.db.query('entity_types' as any).collect()
      const match = rows.find((r: any) => r.id === args.entityTypeName)
      if (!match) {
        console.error('❌ Entity type UUID not found:', args.entityTypeName)
        return null
      }
      entityTypeCache.set(normalizedName, match.id)
      return match.id
    }

    const rows = await ctx.db.query('entity_types' as any).collect()
    const row = rows.find((r: any) => r.name?.toLowerCase() === normalizedName)
    if (!row) {
      console.error('❌ Entity type not found:', normalizedName)
      return null
    }

    entityTypeCache.set(normalizedName, row.id)
    return row.id
  },
})

/**
 * Clear the entity type cache in Convex (called from an action).
 */
export const clearEntityTypeCacheAction = query({
  args: {},
  handler: async () => {
    entityTypeCache.clear()
    return { cleared: true }
  },
})
