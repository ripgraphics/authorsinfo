import { NextResponse } from 'next/server'
import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const resolvedParams = await context.params
    const { id } = resolvedParams

    if (!id) {
      return NextResponse.json({ error: 'Album ID is required' }, { status: 400 })
    }

    // Use the existing query - filter by id and check ownership
    const album = await convexServer.query(api.queries.photoAlbum.getAlbumById, { id })

    if (!album) {
      return NextResponse.json({ error: 'Album not found' }, { status: 404 })
    }

    // Verify user has access (owner or public album)
    if (album.ownerId !== authResult.context.user.id && !album.isPublic) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.json({ data: album })
  } catch (error) {
    console.error('[API] Error getting album:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
