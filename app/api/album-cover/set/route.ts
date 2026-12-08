// @ts-nocheck
import { NextRequest, NextResponse } from 'next/server'
import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const body = await request.json()
    const { albumId, imageId } = body as { albumId: string; imageId: string }

    if (!albumId || !imageId) {
      return NextResponse.json(
        { error: 'albumId and imageId are required' },
        { status: 400 }
      )
    }

    // Verify album exists and user has access
    const result = await fetchMutation(api.mutations.setAlbumCover, { albumId, imageId })

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    console.error('[API] Error setting album cover:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
