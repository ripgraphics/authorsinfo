import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

/**
 * GET /api/timeline?entityType=&entityId=&limit=&offset=
 *
 * Timeline activities backed by Convex `posts` table. Replaces the dead Supabase
 * read so the enterprise timeline component gets real data instead of a 500.
 */
export async function GET(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  const { searchParams } = new URL(request.url)
  const entityType = (searchParams.get('entityType') || '').trim()
  const entityId = (searchParams.get('entityId') || '').trim()
  const limit = Math.max(1, Math.min(parseInt(searchParams.get('limit') || '20', 10), 100))
  const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10))

  if (!entityType || !entityId) {
    return NextResponse.json({ error: 'entityType and entityId are required' }, { status: 400 })
  }

  try {
    const result = await fetchQuery(api.queries.timeline.getTimelineActivities, {
      entityType,
      entityId,
      limit,
      offset,
    })
    return NextResponse.json(result ?? { activities: [], pagination: { limit, offset, count: 0 } })
  } catch (error) {
    console.error('Error fetching timeline:', error)
    return NextResponse.json(
      { activities: [], pagination: { limit, offset, count: 0 } },
      { status: 500 },
    )
  }
}
