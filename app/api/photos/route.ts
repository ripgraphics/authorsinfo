import { NextResponse } from 'next/server'
import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

/**
 * GET /api/photos?id=xxx
 * Fetches a single photo by its image ID using Convex query.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')

  if (!id) {
    return NextResponse.json({ error: 'Photo ID is required' }, { status: 400 })
  }

  try {
    const photo = await convexServer.query(api.queries.photos.getPhoto, { id })
    if (!photo) {
      return NextResponse.json({ error: 'Photo not found' }, { status: 404 })
    }
    return NextResponse.json(photo)
  } catch (error) {
    console.error('[API] GET /api/photos failed:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
