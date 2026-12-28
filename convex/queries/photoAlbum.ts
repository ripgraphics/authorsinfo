import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * List albums by entity ID and type — replaces supabase.from('photo_albums').eq('entity_id', ...).eq('entity_type', ...)
 */
export const listAlbumsByEntity = query({
  args: { entityId: v.string(), entityType: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('photo_albums').collect()
    return rows
      .filter((a: any) => a.entityId === args.entityId || a.entity_id === args.entityId)
      .filter((a: any) => a.entityType === args.entityType || a.entity_type === args.entityType)
      .sort((a: any, b: any) => {
        const aTime = a.createdAt || a.created_at || 0
        const bTime = b.createdAt || b.created_at || 0
        return typeof bTime === 'number' && typeof aTime === 'number' ? bTime - aTime : 0
      })
  },
})

/**
 * Get album by ID — replaces supabase.from('photo_albums').eq('id', id)
 */
export const getAlbumById = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const album = await ctx.db
      .query('photo_albums')
      .filter(q => q.eq(q.field('id'), args.id))
      .first()
    return album ?? null
  },
})

/**
 * Get all images in an album with their full image data.
 * Replaces supabase.from('album_images').eq('albumId', ...).select(...)
 */
export const getAlbumImages = query({
  args: { albumId: v.string() },
  handler: async (ctx, args) => {
    // Album rows use the snake_case `album_id` column (imported from
    // Supabase); `albumId` does not exist, so filtering on it matches nothing.
    const rows = await ctx.db
      .query('album_images')
      .filter(q => q.eq(q.field('album_id'), args.albumId))
      .collect()

    // Resolve each image_id back to the full image record
    const result = []
    for (const row of rows) {
      const imgId = row.imageId || row.image_id
      if (!imgId) continue
      const image = await ctx.db
        .query('images')
        .filter(q => q.eq(q.field('id'), imgId))
        .first()
      if (image) {
        result.push({
          ...row,
          image,
        })
      }
    }
    return result.sort(
      (a: any, b: any) =>
        (b.sequenceNumber || b.sequence_number || 0) -
        (a.sequenceNumber || a.sequence_number || 0),
    )
  },
})
