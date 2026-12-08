import { NextResponse } from 'next/server'
import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function GET(request: Request) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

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

    // Check access permission
    if (album.ownerId !== authResult.context.user.id && !album.isPublic) {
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
