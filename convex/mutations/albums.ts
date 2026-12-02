import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Update album_image metadata (alt_text, description).
 * Replaces supabase.from('album_images').update({...}).eq('album_id', ...).eq('image_id', ...)
 */
export const updateAlbumImageMeta = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
    altText: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('album_images')
      .filter(q =>
        q.and(
          q.eq(q.field('albumId'), args.albumId),
          q.eq(q.field('imageId'), args.imageId),
        ),
      )
      .first()

    if (!row) return null

    const updates: Record<string, any> = {}
    if (args.altText !== undefined) updates.alt_text = args.altText
    if (args.description !== undefined) updates.description = args.description

    await ctx.db.patch(row._id, updates as any)
    return { success: true, row }
  },
})

/**
 * Update album image settings (is_cover, is_featured).
 * Replaces supabase.from('album_images').update({...}).eq(...)
 */
export const updateAlbumImageSettings = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
    isCover: v.optional(v.boolean()),
    isFeatured: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('album_images')
      .filter(q =>
        q.and(
          q.eq(q.field('albumId'), args.albumId),
          q.eq(q.field('imageId'), args.imageId),
        ),
      )
      .first()

    if (!row) return null

    const updates: Record<string, any> = {}
    if (args.isCover !== undefined) updates.is_cover = args.isCover
    if (args.isFeatured !== undefined) updates.is_featured = args.isFeatured

    await ctx.db.patch(row._id, updates as any)
    return { success: true, row }
  },
})

/**
 * Unset cover flag for all images in an album (used before setting new cover).
 * Replaces supabase.from('album_images').update({is_cover: false}).eq('album_id', ...).eq('is_cover', true)
 */
export const unsetAlbumCover = mutation({
  args: { albumId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query('album_images')
      .filter(q =>
        q.and(
          q.eq(q.field('albumId'), args.albumId),
          q.eq(q.field('is_cover'), true),
        ),
      )
      .collect()

    for (const row of rows) {
      await ctx.db.patch(row._id, { is_cover: false } as any)
    }
    return { updated: rows.length }
  },
})

/**
 * Full save-album-photo-edit: replaces the entire block of 6 Supabase calls.
 * Handles album_images metadata, settings, cover unsetting, and optional publisher avatar update.
 */
export const saveAlbumPhotoEdit = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
    entityType: v.optional(v.string()),
    entityId: v.optional(v.string()),
    altText: v.optional(v.string()),
    description: v.optional(v.string()),
    isFeatured: v.optional(v.boolean()),
    isCover: v.optional(v.boolean()),
    wasCover: v.optional(v.boolean()),
    isNewCover: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    // 1. Update album_images meta (alt_text / description)
    if (args.altText !== undefined || args.description !== undefined) {
      const metaRow = await ctx.db
        .query('album_images')
        .filter(q =>
          q.and(
            q.eq(q.field('albumId'), args.albumId),
            q.eq(q.field('imageId'), args.imageId),
          ),
        )
        .first()
      if (metaRow) {
        const updates: Record<string, any> = {}
        if (args.altText !== undefined) updates.alt_text = args.altText
        if (args.description !== undefined) updates.description = args.description
        await ctx.db.patch(metaRow._id, updates as any)
      }
    }

    // 2. If setting new cover, unset previous covers first
    let wasPreviousCover = false
    if (args.isNewCover === true && args.wasCover === false) {
      const prevCoverRows = await ctx.db
        .query('album_images')
        .filter(q =>
          q.and(
            q.eq(q.field('albumId'), args.albumId),
            q.eq(q.field('is_cover'), true),
          ),
        )
        .collect()
      for (const r of prevCoverRows) {
        await ctx.db.patch(r._id, { is_cover: false } as any)
        wasPreviousCover = true
      }
    }

    // 3. Update album_images settings (is_cover, is_featured)
    if (args.isCover !== undefined || args.isFeatured !== undefined) {
      const settingsRow = await ctx.db
        .query('album_images')
        .filter(q =>
          q.and(
            q.eq(q.field('albumId'), args.albumId),
            q.eq(q.field('imageId'), args.imageId),
          ),
        )
        .first()
      if (settingsRow) {
        const updates: Record<string, any> = {}
        if (args.isCover !== undefined) updates.is_cover = args.isCover
        if (args.isFeatured !== undefined) updates.is_featured = args.isFeatured
        await ctx.db.patch(settingsRow._id, updates as any)
      }
    }

    // 4. For publisher avatar albums, update publisher_image_id on publishers table
    if (
      args.entityType === 'publisher' &&
      args.entityId &&
      args.isNewCover === true &&
      args.wasCover === false
    ) {
      const album = await ctx.db
        .query('photo_albums')
        .filter(q => q.eq(q.field('id'), args.albumId))
        .first()
      if (album) {
        const isAvatarAlbum =
          album.name === 'Avatar Images' || album.metadata?.album_purpose === 'avatar'
        if (isAvatarAlbum) {
          const pub = await ctx.db
            .query('publishers')
            .filter(q => q.eq(q.field('id'), args.entityId))
            .first()
          if (pub) {
            await ctx.db.patch(pub._id, { publisher_image_id: args.imageId } as any)
          }
        }
      }
    }

    return {
      success: true,
      isPreviouslyCover: wasPreviousCover,
      isNowCover: args.isCover === true,
    }
  },
})

/**
 * Patch the images table directly (used when no album context exists).
 */
export const patchImageRecord = mutation({
  args: {
    imageId: v.string(),
    altText: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const imgRow = await ctx.db.query('images').filter(q => q.eq(q.field('id'), args.imageId)).first()
    if (!imgRow) return { success: false as const }

    const updates: Record<string, any> = {}
    if (args.altText !== undefined) updates.alt_text = args.altText
    if (args.description !== undefined) updates.description = args.description

    await ctx.db.patch(imgRow._id, updates as any)
    return { success: true as const }
  },
})
