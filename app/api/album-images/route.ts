import { NextResponse } from 'next/server'
import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import { getOptionalConvexUser } from '@/lib/auth/convex-ssr'

export async function GET(request: Request) {
  try {
    const authResult = await getOptionalConvexUser()

    const { searchParams } = new URL(request.url)
    const albumId = searchParams.get('albumId')

    if (!albumId) {
      return NextResponse.json({ error: 'albumId query parameter is required' }, { status: 400 })
    }

    // Get album first to verify access
    const album = await convexServer.query(api.queries.photoAlbum.getAlbumById, { id: albumId })
    if (!album) {
      return NextResponse.json({ error: 'Album not found' }, { status: 404 })
    }

    // Check access permission: owner or public album. Album rows use
    // snake_case fields (owner_id / is_public). owner_id holds the Convex
    // user _id (legacy Supabase UUID values were remapped by the one-shot
    // convex/mutations/remap_album_owner_ids.ts migration).
    const viewerId = authResult?.user.id ?? null
    const albumOwnerId: string | null = album.owner_id ?? album.ownerId ?? null
    const isPublic: boolean = album.is_public ?? album.isPublic ?? false
    const isOwner =
      viewerId !== null && albumOwnerId !== null && albumOwnerId === viewerId
    if (!isOwner && !isPublic) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Get album images with joined image data
    const images = await convexServer.query(api.queries.photoAlbum.getAlbumImages, { albumId })

    return NextResponse.json(images)
  } catch (error) {
    console.error('[API] Error listing album images:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
