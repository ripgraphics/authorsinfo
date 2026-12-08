import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Create a new photo album
 */
export const createAlbum = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    entityId: v.string(),
    entityType: v.string(),
    ownerId: v.optional(v.string()),
    isPublic: v.optional(v.boolean()),
    monetizationEnabled: v.optional(v.boolean()),
    premiumContent: v.optional(v.boolean()),
    communityFeatures: v.optional(v.boolean()),
    aiEnhanced: v.optional(v.boolean()),
    analyticsEnabled: v.optional(v.boolean()),
    metadata: v.optional(v.record(v.string(), v.any())),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    const album = await ctx.db.insert('photo_albums', {
      name: args.name,
      description: args.description ?? null,
      entity_id: args.entityId,
      entity_type: args.entityType,
      owner_id: args.ownerId ?? args.entityId,
      is_public: args.isPublic ?? false,
      monetization_enabled: args.monetizationEnabled ?? false,
      premium_content: args.premiumContent ?? false,
      community_features: args.communityFeatures ?? false,
      ai_enhanced: args.aiEnhanced ?? false,
      analytics_enabled: args.analyticsEnabled ?? false,
      metadata: args.metadata ?? {
        total_images: 0,
        total_size: 0,
        last_modified: new Date().toISOString(),
        premium_subscribers: 0,
        revenue_share: 0,
        active_followers: 0,
        community_score: 0,
      },
      created_at: now,
      updated_at: now,
    })
    return { id: album }
  },
})
