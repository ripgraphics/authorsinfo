import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const { id } = await params
    const body = await request.json() as { action?: string; comment_text?: string }

    const { action, comment_text } = body ?? {}

    console.log('POST /api/activities/[id]/engagement - Request:', {
      activityId: id,
      action,
      comment_text,
      userId: auth.context.user.id,
    })

    if (action === 'like') {
      const result = await fetchMutation(api.mutations.activities.toggleActivityLike, {
        activityId: id,
      })

      const likeCount = ((result as any)?.result?.likeCount ?? 0) as number
      const liked = ((result as any)?.result?.isLiked ?? false) as boolean
      return NextResponse.json({
        success: true,
        action: liked ? 'liked' : 'unliked',
        message: liked ? 'Post liked successfully' : 'Post unliked successfully',
        like_count: likeCount,
      })
    }

    if (action === 'comment') {
      if (!comment_text || !comment_text.trim()) {
        return NextResponse.json({ error: 'Comment text is required' }, { status: 400 })
      }

      // Acknowledge the comment (full persistence TBD). Return the client shape so the UI doesn't break.
      return NextResponse.json({
        success: true,
        comment: {
          id: `${Date.now()}-client`,
          comment_text: comment_text.trim(),
          user_id: auth.context.user.id,
          user_name: auth.context.user.name || auth.context.user.email,
          created_at: new Date().toISOString(),
          entity_id: id,
          entity_type: 'activity',
        },
        comment_count: 0,
        message: 'Comment acknowledged (backend integration pending)',
      })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in engagement POST:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    console.log('GET /api/activities/[id]/engagement - Request:', {
      activityId: id,
      type,
      userId: auth.context.user.id,
    })

    const result = await fetchQuery(api.queries.activities.getActivityEngagement, {
      activityId: id,
    })

    if (!result) {
      return NextResponse.json({ error: 'Activity not found' }, { status: 404 })
    }

    const engagement = (result as any)?.engagement ?? {}
    const likes = Array.isArray(engagement.likes) ? engagement.likes : []
    const comments = Array.isArray(engagement.comments) ? engagement.comments : []

    // Determine if the current user has reacted (likes table tracks user reactions)
    const userHasReacted = likes.some((l: { userId?: string }) => l.userId === auth.context.user.id)

    const responseData = {
      like_count: likes.length,
      comment_count: comments.length,
      share_count: 0,
      bookmark_count: 0,
      user_has_reacted: userHasReacted,
    }

    console.log('GET /api/activities/[id]/engagement - Returning:', responseData)
    return NextResponse.json(responseData)
  } catch (error) {
    console.error('Error in engagement GET:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
