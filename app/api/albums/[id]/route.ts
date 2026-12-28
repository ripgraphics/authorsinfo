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

    // Verify user has access (owner or public album). Album rows use
    // snake_case fields; owner_id holds the Convex user _id.
    const albumOwnerId: string | null = album.owner_id ?? album.ownerId ?? null
    const isPublic: boolean = album.is_public ?? album.isPublic ?? false
    if (albumOwnerId !== authResult.context.user.id && !isPublic) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.json({ data: album })
  } catch (error) {
    console.error('[API] Error getting album:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
