import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

/**
 * GET /api/timeline?entityType=&entityId=&limit=&offset=
 *
 * Timeline activities backed by Convex `posts` table. Replaces the dead Supabase
 * read so the enterprise timeline component gets real data instead of a 500.
 * Public read endpoint: anonymous callers only receive public posts — the
 * Convex query enforces that via `ctx.auth.getUserIdentity()`, so no auth
 * gate is required (this endpoint is called from public entity pages).
 */
export async function GET(request: NextRequest) {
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
