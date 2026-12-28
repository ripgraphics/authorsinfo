import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Record an uploaded image — mirrors `uploadImage` server action.
 * The actual Cloudinary upload happens client-side; this records the metadata.
 */
export const recordImageUpload = mutation({
  args: {
    url: v.string(),
    altText: v.optional(v.string()),
    storageProvider: v.optional(v.string()),
    storagePath: v.optional(v.string()),
    originalFilename: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    mimeType: v.optional(v.string()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const now = new Date().toISOString()

    const image = await ctx.db.insert('images', {
      url: args.url,
      altText: args.altText ?? '',
      storageProvider: args.storageProvider ?? 'cloudinary',
      storagePath: args.storagePath ?? 'general',
      originalFilename: args.originalFilename ?? null,
      fileSize: args.fileSize ?? null,
      mimeType: args.mimeType ?? null,
      metadata: args.metadata ?? null,
      uploadedBy: supabaseUserId,
      createdAt: now,
      updatedAt: now,
    })

    // Maintain profiles.avatar_image_id / cover_image_id when this image is an
    // avatar or cover linked to a user/author entity. The resolver
    // (shared/images.ts) reads these columns as the source of truth.
    const meta = (args.metadata ?? null) as
      | { entity_id?: string | null; entity_type?: string | null; image_type?: string | null }
      | null
    if (meta && meta.entity_id && meta.image_type) {
      const entityTypes = ['user', 'author']
      if (entityTypes.includes(meta.entity_type ?? '')) {
        const users = await ctx.db.query('users').collect()
        const targetUser = users.find((u: any) => u.supabaseId === meta.entity_id || u._id === meta.entity_id)
        if (targetUser) {
          const profiles = await ctx.db.query('profiles').collect()
          const profile = profiles.find((p: any) => p.userId === targetUser.supabaseId || p.supabaseId === targetUser.supabaseId || p.userId === targetUser._id)
          if (profile) {
            const field = meta.image_type === 'cover' || meta.image_type === 'entity_header_cover' || meta.image_type === 'author_cover'
              ? 'cover_image_id'
              : 'avatar_image_id'
            await ctx.db.patch(profile._id, {
              [field]: image,
              updatedAt: new Date().toISOString(),
            })
          }
        }
      }
    }

    return { success: true, image }
  },
})

/**
 * Record an album image — mirrors album image creation in upload-photo.
 */
export const addAlbumImage = mutation({
  args: {
    albumId: v.string(),
    imageId: v.string(),
    displayOrder: v.optional(v.number()),
    isCover: v.optional(v.boolean()),
    isFeatured: v.optional(v.boolean()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    // Get next display order if not provided
    let displayOrder = args.displayOrder
    if (displayOrder === undefined) {
      const maxOrder = await ctx.db
        .query('album_images')
        .filter(q => q.eq(q.field('albumId'), args.albumId))
        .collect()
      displayOrder = maxOrder.length
    }

    const albumImage = await ctx.db.insert('album_images', {
      albumId: args.albumId,
      imageId: args.imageId,
      displayOrder,
      isCover: args.isCover ?? false,
      isFeatured: args.isFeatured ?? false,
      metadata: args.metadata ?? null,
      createdAt: now,
    })

    return { success: true, albumImage }
  },
})
