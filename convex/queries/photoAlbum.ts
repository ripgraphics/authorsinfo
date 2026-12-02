import { query } from '../_generated/server'
import { v } from 'convex/values'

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
    const rows = await ctx.db
      .query('album_images')
      .filter(q => q.eq(q.field('albumId'), args.albumId))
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
