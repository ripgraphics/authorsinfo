import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function GET(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'user'
    const limit = Math.min(Math.max(Number(searchParams.get('limit') ?? 20), 1), 500)
    const offset = Math.max(Number(searchParams.get('offset') ?? 0), 0)
    const activityType = searchParams.get('activity_type') || undefined
    const entityType = searchParams.get('entity_type') || undefined

    let result: any
    if (type === 'public') {
      result = await fetchQuery(api.queries.activities.getPublicFeedActivities, {
        currentUserId: auth.context.user.id,
        limit,
        offset,
      })
    } else {
      result = await fetchQuery(api.queries.activities.getUserFeedActivities, {
        userId: auth.context.user.id,
        limit,
        offset,
      })
    }

    const activities: any[] = ((result as any)?.activities ?? []) as any[]
    let filteredData = activities

    // Apply server-side filters that Convex queries don't support yet.
    if (activityType) {
      filteredData = filteredData.filter((a: any) => a.activityType === activityType || a.activity_type === activityType)
    }
    if (entityType) {
      filteredData = filteredData.filter((a: any) => a.entityType === entityType || a.entity_type === entityType)
    }

    // Engagement counts per activity — currently zero; will be wired via a future Convex helper.
    const activitiesWithCounts = filteredData.map((activity: any) => ({
      ...activity,
      like_count: 0,
      comment_count: 0,
    }))

    return NextResponse.json({
      activities: activitiesWithCounts,
      pagination: {
        limit,
        offset,
        total: activitiesWithCounts.length,
        has_more: activitiesWithCounts.length === limit,
      },
    })
  } catch (error) {
    console.error('Unexpected error in activities API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const activity_type = typeof body.activity_type === 'string' ? body.activity_type : ''
    if (!activity_type) {
      return NextResponse.json({ error: 'Activity type is required' }, { status: 400 })
    }

    await fetchMutation(api.mutations.activities.createActivity, {
      activityType: activity_type,
      entityType: typeof body.entity_type === 'string' ? body.entity_type : undefined,
      entityId: typeof body.entity_id === 'string' ? body.entity_id : undefined,
      isPublic: body.is_public !== false,
      metadata: typeof body.metadata === 'object' && body.metadata !== null ? (body.metadata as Record<string, unknown>) : {},
      groupId: typeof body.group_id === 'string' ? body.group_id : undefined,
      bookId: typeof body.book_id === 'string' ? body.book_id : undefined,
      authorId: typeof body.author_id === 'string' ? body.author_id : undefined,
      eventId: typeof body.event_id === 'string' ? body.event_id : undefined,
      content: typeof body.content === 'string' ? body.content : undefined,
    })

    return NextResponse.json(
      { message: 'Activity created successfully', activity: { id: `${Date.now()}-synthetic`, activity_type } },
      { status: 201 }
    )
  } catch (error) {
    console.error('Unexpected error creating activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/activities/[id] — update an existing activity
export async function PUT(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown> | null
    if (!body?.id) {
      return NextResponse.json({ error: 'Activity ID is required' }, { status: 400 })
    }

    const allowedTypes = [
      'post_created', 'book_review', 'book_share', 'reading_progress',
      'book_added', 'author_follow', 'book_recommendation',
    ]
    const activityType = typeof body.activity_type === 'string' ? body.activity_type : undefined
    const contentType = typeof body.content_type === 'string' ? body.content_type : undefined
    const isEditable =
      activityType ? allowedTypes.includes(activityType) :
      contentType ? ['text', 'image', 'video'].includes(contentType) : true

    if (!isEditable) {
      return NextResponse.json(
        { error: `Activity type '${activityType}' cannot be edited` },
        { status: 400 }
      )
    }

    await fetchMutation(api.mutations.activities.updateActivity, {
      id: String(body.id),
      content: typeof body.text === 'string' ? body.text : undefined,
      imageUrl: typeof body.image_url === 'string' ? body.image_url : undefined,
      linkUrl: typeof body.link_url === 'string' ? body.link_url : undefined,
      visibility: typeof body.visibility === 'string' ? body.visibility : undefined,
    })

    return NextResponse.json({ success: true, message: 'Activity updated successfully' })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg === 'Activity not found') return NextResponse.json({ error: 'Activity not found' }, { status: 404 })
    if (msg === 'You can only edit your own activities') {
      return NextResponse.json({ error: 'You can only edit your own activities' }, { status: 403 })
    }
    console.error('Error updating activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/activities/[id] — delete an existing activity
export async function DELETE(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown> | null
    const id = body?.id ? String(body.id) : ''
    if (!id) {
      return NextResponse.json({ error: 'Missing activity ID' }, { status: 400 })
    }

    await fetchMutation(api.mutations.activities.deleteActivity, { id })

    return NextResponse.json({ success: true, message: 'Activity deleted successfully' })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg === 'Activity not found') return NextResponse.json({ error: 'Activity not found' }, { status: 404 })
    if (msg === 'You can only delete your own activities') {
      return NextResponse.json({ error: 'You can only delete your own activities' }, { status: 403 })
    }
    console.error('Error deleting activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}