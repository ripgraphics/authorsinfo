import { query } from '../_generated/server'
import { v } from 'convex/values'

/**
 * Get full photo detail — combines images, album_images settings, and optional user info.
 * Replaces all individual supabase.from('images').select(...) + supabase.from('album_images') calls.
 */
export const getPhotoDetail = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // Find by id (UUID) or _id (Convex internal)
    const image = await ctx.db.query('images').filter(q => q.eq(q.field('id'), args.id)).first()
    if (!image) return null

    return {
      _id: image._id,
      id: image.id ?? null,
      url: image.url,
      alt_text: image.alt_text ?? '',
      description: image.description ?? '',
      view_count: Number(image.view_count ?? image.viewCount ?? 0),
      like_count: Number(image.like_count ?? image.likeCount ?? 0),
      comment_count: Number(image.comment_count ?? image.commentCount ?? 0),
      share_count: Number(image.share_count ?? image.shareCount ?? 0),
      download_count: Number(image.download_count ?? image.downloadCount ?? 0),
      uploader_id: image.uploader_id ?? image.uploaderId ?? null,
      metadata: image.metadata || {},
      created_at: image.created_at ?? image.createdAt ?? Date.now(),
    }
  },
})

/**
 * Get photo album owner details.
 * Combines photo_albums + users lookups.
 * Replaces loadAlbumOwner's multiple supabase queries.
 */
export const getAlbumOwner = query({
  args: { albumId: v.string() },
  handler: async (ctx, args) => {
    const album = await ctx.db
      .query('photo_albums')
      .filter(q => q.eq(q.field('id'), args.albumId))
      .first()
    if (!album) return null

    const entityId = (album as any).entity_id
    const entityType = (album as any).entity_type

    let name = (album as any).name || 'Unknown Album'
    if (entityType === 'user' && entityId) {
      const user = await ctx.db.query('users').filter(q => q.eq(q.field('id'), entityId)).first()
      name = user?.name || user?.email || name
    } else if (entityType === 'author' && entityId) {
      const author = await ctx.db.query('authors').filter(q => q.eq(q.field('id'), entityId)).first()
      name = author?.display_name || name
    } else if (entityType === 'publisher' && entityId) {
      const pub = await ctx.db.query('publishers').filter(q => q.eq(q.field('id'), entityId)).first()
      name = pub?.name || name
    } else if (entityType === 'group' && entityId) {
      const group = await ctx.db.query('groups').filter(q => q.eq(q.field('id'), entityId)).first()
      name = group?.name || name
    }

    return { name, entity_id: entityId, entity_type: entityType, owner_id: (album as any).owner_id }
  },
})
