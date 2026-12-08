import { mutation } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Increment view count for a photo/image.
 * Replaces supabase.rpc('increment', { table: 'images', id, column: 'view_count' })
 */
export const recordView = mutation({
  args: { imageId: v.string() },
  handler: async (ctx, args) => {
    const img = await ctx.db
      .query('images')
      .filter(q => q.eq(q.field('id'), args.imageId))
      .first()
    if (!img) return false
    const current = Number(img.view_count ?? img.viewCount ?? 0)
    await ctx.db.patch(img._id, { view_count: current + 1 } as any)
    return true
  },
})

/**
 * Toggle like on a photo/image.
 * Replaces supabase.from('photo_likes').upsert / delete logic.
 */
export const toggleLike = mutation({
  args: { imageId: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('photo_likes')
      .filter(q =>
        q.and(
          q.eq(q.field('imageId'), args.imageId),
          q.eq(q.field('userId'), args.userId),
        ),
      )
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
      // Decrement counter
      const img = await ctx.db
        .query('images')
        .filter(q => q.eq(q.field('id'), args.imageId))
        .first()
      if (img) {
        const c = Number(img.like_count ?? img.likeCount ?? 0)
        await ctx.db.patch(img._id, { like_count: Math.max(0, c - 1) } as any)
      }
      return { liked: false, like_count: img ? Number(img.like_count ?? img.likeCount ?? 0) : 0 }
    } else {
      await ctx.db.insert('photo_likes', {
        imageId: args.imageId,
        userId: args.userId,
        created_at: Date.now(),
      } as any)
      const img = await ctx.db.query('images').filter(q => q.eq(q.field('id'), args.imageId)).first()
      if (img) {
        const c = Number(img.like_count ?? img.likeCount ?? 0)
        await ctx.db.patch(img._id, { like_count: c + 1 } as any)
      }
      return { liked: true, like_count: img ? Number(img.like_count ?? img.likeCount ?? 0) : 0 }
    }
  },
})

/**
 * Record a share event.
 * Replaces supabase.from('photo_shares').insert(...)
 */
export const recordShare = mutation({
  args: {
    imageId: v.string(),
    userId: v.string(),
    platform: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('photo_shares', {
      imageId: args.imageId,
      userId: args.userId,
      platform: args.platform ?? 'copy',
      created_at: Date.now(),
    } as any)
    return true
  },
})

/**
 * Record a download event.
 * Replaces supabase.rpc('increment', { table: 'images', id, column: 'download_count' })
 */
export const recordDownload = mutation({
  args: { imageId: v.string() },
  handler: async (ctx, args) => {
    const img = await ctx.db
      .query('images')
      .filter(q => q.eq(q.field('id'), args.imageId))
      .first()
    if (!img) return false
    const current = Number(img.download_count ?? img.downloadCount ?? 0)
    await ctx.db.patch(img._id, { download_count: current + 1 } as any)
    return true
  },
})

/**
 * Create a photo tag entry.
 * Replaces supabase.from('photo_tags').insert(...)
 */
export const addPhotoTag = mutation({
  args: {
    imageId: v.string(),
    entityType: v.string(),
    entityId: v.string(),
    entityName: v.string(),
    x: v.number(),
    y: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('photo_tags', {
      imageId: args.imageId,
      entityType: args.entityType,
      entityId: args.entityId,
      entityName: args.entityName,
      xPos: args.x,
      yPos: args.y,
      created_at: Date.now(),
    } as any)
    return true
  },
})

/**
 * Patch the main images table record (alt_text/description).
 * Replaces supabase.from('images').update({...}).eq('id', ...)
 */
export const updateImage = mutation({
  args: {
    imageId: v.string(),
    altText: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const img = await ctx.db
      .query('images')
      .filter(q => q.eq(q.field('id'), args.imageId))
      .first()
    if (!img) return { success: false }

    const updates: Record<string, any> = {}
    if (args.altText !== undefined) updates.alt_text = args.altText
    if (args.description !== undefined) updates.description = args.description
    await ctx.db.patch(img._id, updates as any)
    return { success: true }
  },
})

/**
 * Remove an image from an album by deleting the album_images row.
 * Replaces supabase.from('album_images').delete().eq('album_id',...).eq('image_id',...)
 */
export const deleteAlbumImage = mutation({
  args: { albumId: v.string(), imageId: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('album_images')
      .filter(
        q =>
          q.and(q.eq(q.field('albumId'), args.albumId), q.eq(q.field('imageId'), args.imageId)),
      )
      .first()
    if (!row) return null
    await ctx.db.delete(row._id)
    return { success: true }
  },
})

/**
 * Save photo edits: updates album_images metadata+settings AND the images table.
 * Mirrors the two-supabase-call pattern in enterprise-photo-viewer.savePhotoEdits.
 */
export const savePhotoEdits = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
    altText: v.optional(v.string()),
    description: v.optional(v.string()),
    isFeatured: v.optional(v.boolean()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    // 1. Update album_images settings (is_featured) and metadata
    if (args.isFeatured !== undefined || args.metadata !== undefined) {
      const albumRow = await ctx.db
        .query('album_images')
        .filter(
          q =>
            q.and(q.eq(q.field('albumId'), args.albumId), q.eq(q.field('imageId'), args.imageId)),
        )
        .first()
      if (albumRow) {
        const updates: Record<string, any> = {}
        if (args.isFeatured !== undefined) updates.is_featured = args.isFeatured
        if (args.metadata !== undefined) updates.metadata = args.metadata
        await ctx.db.patch(albumRow._id, updates as any)
      }
    }

    // 2. Update the images table record (alt_text/description via metadata.title)
    if (
      args.altText !== undefined ||
      (args.metadata && typeof args.metadata === 'object' && args.metadata.title !== undefined)
    ) {
      const imgRow = await ctx.db
        .query('images')
        .filter(q => q.eq(q.field('id'), args.imageId))
        .first()
      if (imgRow) {
        const updates: Record<string, any> = {}
        if (args.altText !== undefined) updates.alt_text = args.altText
        if (args.description !== undefined) updates.description = args.description
        if (args.metadata !== undefined) updates.metadata = args.metadata
        await ctx.db.patch(imgRow._id, updates as any)
      }
    }

    return { success: true }
  },
})

/**
 * Like/unlike a comment (used in comments section).
 * Replaces supabase.from('comment_likes').upsert/delete logic.
 */
export const toggleCommentLike = mutation({
  args: { commentId: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('comment_likes')
      .filter(q =>
        q.and(
          q.eq(q.field('commentId'), args.commentId),
          q.eq(q.field('userId'), args.userId),
        ),
      )
      .first()

    if (existing) {
      await ctx.db.delete(existing._id)
      return { liked: false }
    } else {
      await ctx.db.insert('comment_likes', {
        commentId: args.commentId,
        userId: args.userId,
        created_at: Date.now(),
      } as any)
      return { liked: true }
    }
  },
})


/**
 * Delete an image record from the images table.
 * Replaces supabaseAdmin.from('images').delete().eq('id', id)
 */
export const deleteImage = mutation({
  args: { imageId: v.string() },
  handler: async (ctx, args) => {
    const all = await ctx.db.query('images').collect()
    const img = all.find((r: any) => r.id === args.imageId)
    if (!img) return { success: false, error: 'Image not found' }
    await ctx.db.delete(img._id)
    return { success: true }
  },
})
