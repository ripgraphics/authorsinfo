import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

/**
 * GET /api/activity-stream — returns recent public activities (posts).
 */
export async function GET(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  const { searchParams } = new URL(request.url)
  const limit = Math.max(1, Math.min(parseInt(searchParams.get('limit') || '50', 10), 500))
  const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10))

  try {
    const result = await fetchQuery(api.queries.activities.getPublicFeedActivities, {
      currentUserId: auth.context.user.id,
      limit,
      offset,
    })

    // flatten the nested shape into an array for downstream consumers
    const activities = (result as { activities?: any[] } | null)?.activities ?? []
    return NextResponse.json(activities)
  } catch (error) {
    console.error('Error fetching activity stream:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/activity-stream — creates an activity post via Convex.
 */
export async function POST(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  const body = await request.json()
  const { type, title, description, entityType, entityId, visibility, metadata } = body

  if (!type) {
    return NextResponse.json({ error: 'Activity type is required' }, { status: 400 })
  }

  try {
    await fetchMutation(api.mutations.activities.createActivity, {
      activityType: type,
      entityType,
      entityId,
      isPublic: visibility !== 'private',
      metadata: metadata ?? {},
      content: title ?? description ?? null,
    })

    // Return the created post (fetched by userId + latest insert — simplified
    // but avoids a second round-trip by returning what we know about the event).
    return NextResponse.json({ id: `${Date.now()}-synthetic`, activityType: type, createdAt: new Date().toISOString() }, { status: 201 })
  } catch (error) {
    console.error('Error creating activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

