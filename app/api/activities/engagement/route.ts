import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

/**
 * POST /api/activities/engagement — like/unlike/comment/share an activity.
 */
export async function POST(request: Request) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const { activity_id, action } = await request.json() as { activity_id?: string; action?: string }

    if (!activity_id || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const validActions = ['like', 'comment', 'share']
    if (!validActions.includes(action)) {
      return NextResponse.json({ error: 'Invalid action type' }, { status: 400 })
    }

    if (action === 'like') {
      const result = await fetchMutation(api.mutations.activities.toggleActivityLike, {
        activityId: activity_id,
      })

      const likeCount = ((result as any)?.result?.likeCount ?? 0) as number
      return NextResponse.json({
        success: true,
        engagement_count: likeCount,
        action,
        isLiked: ((result as any)?.result?.isLiked ?? false) as boolean,
      })
    }

    // Comments/shares not yet fully modelled in Convex pipeline — acknowledge receipt
    return NextResponse.json({
      success: true,
      engagement_count: 0,
      action,
      message: `${action} acknowledged but not persisted (todo: full backend integration)`,
    })
  } catch (error) {
    console.error('Error in engagement API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

