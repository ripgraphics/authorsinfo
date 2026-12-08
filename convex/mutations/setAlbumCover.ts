import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Set cover image for an album
 */
export const setAlbumCover = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
  },
  handler: async (ctx, args) => {
    // First, unset all covers for this album
    const existingCovers = await ctx.db
      .query('album_images')
      .filter(q =>
        q.and(
          q.eq(q.field('albumId'), args.albumId),
          q.eq(q.field('is_cover'), true),
        ),
      )
      .collect()

    for (const row of existingCovers) {
      await ctx.db.patch(row._id, { is_cover: false } as any)
    }

    // Now set the new cover
    const targetRow = await ctx.db
      .query('album_images')
      .filter(q =>
        q.and(
          q.eq(q.field('albumId'), args.albumId),
          q.eq(q.field('imageId'), args.imageId),
        ),
      )
      .first()

    if (!targetRow) {
      // Image not in album, insert it
      const now = Date.now()
      const newId = await ctx.db.insert('album_images', {
        album_id: args.albumId,
        image_id: args.imageId,
        display_order: 0,
        is_cover: true,
        is_featured: false,
        metadata: {},
        created_at: now,
        updated_at: now,
        view_count: 0,
        like_count: 0,
        share_count: 0,
        revenue_generated: 0,
      } as any)

      // Also update album's cover_image_id
      const album = await ctx.db
        .query('photo_albums')
        .filter(q => q.eq(q.field('id'), args.albumId))
        .first()

      if (album) {
        await ctx.db.patch(album._id, { cover_image_id: args.imageId } as any)
      }

      return { success: true, rowId: newId }
    }

    await ctx.db.patch(targetRow._id, { is_cover: true } as any)

    // Update album's cover_image_id
    const album = await ctx.db
      .query('photo_albums')
      .filter(q => q.eq(q.field('id'), args.albumId))
      .first()

    if (album) {
      await ctx.db.patch(album._id, { cover_image_id: args.imageId } as any)
    }

    return { success: true, rowId: targetRow._id }
  },
})
