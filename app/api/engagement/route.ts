import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { convexServer } from '@/lib/convex-server'

const readClient = convexServer

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const entityType = searchParams.get('entity_type')
    const entityId = searchParams.get('entity_id')

    if (!entityType || !entityId) {
      return NextResponse.json({ error: 'entity_type and entity_id are required' }, { status: 400 })
    }

    const result = await readClient.query(api.queries.engagement.getEntityEngagement, {
      entityType,
      entityId,
    })

    const engagement = (result as {
      likes_count?: number
      comments_count?: number
      unique_reactors_count?: number
      unique_commenters_count?: number
      recent_likes?: any[]
      recent_comments?: any[]
    }) ?? {}

    return NextResponse.json({
      likes_count: Number(engagement.likes_count ?? 0),
      comments_count: Number(engagement.comments_count ?? 0),
      unique_reactors_count: Number(engagement.unique_reactors_count ?? 0),
      unique_commenters_count: Number(engagement.unique_commenters_count ?? 0),
      recent_likes: Array.isArray(engagement.recent_likes) ? engagement.recent_likes : [],
      recent_comments: Array.isArray(engagement.recent_comments) ? engagement.recent_comments : [],
    })
  } catch (error) {
    console.error('GET /api/engagement error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const entityId = typeof body.entity_id === 'string' ? body.entity_id : ''
    const entityType = typeof body.entity_type === 'string' ? body.entity_type : ''
    const engagementType = typeof body.engagement_type === 'string' ? body.engagement_type : ''
    const content = typeof body.content === 'string' ? body.content : undefined
    const parentId = typeof body.parent_id === 'string' ? body.parent_id : undefined

    if (!entityId || !entityType || !engagementType) {
      return NextResponse.json(
        { error: 'entity_id, entity_type, and engagement_type are required' },
        { status: 400 }
      )
    }

    switch (engagementType) {
      case 'like': {
        const likeResult = await fetchMutation(api.queries.engagement.toggleLike, {
          entityType,
          entityId,
        })
        const liked = (likeResult as { liked?: boolean })?.liked ?? false
        return NextResponse.json({
          action: liked ? 'liked' : 'unliked',
          message: liked ? 'Post liked successfully' : 'Post unliked successfully',
          liked,
        })
      }
      case 'comment': {
        if (!content) {
          return NextResponse.json({ error: 'Comment text is required for comment engagement' }, { status: 400 })
        }
        const commentResult = await fetchMutation(api.queries.engagement.addComment, {
          entityType,
          entityId,
          commentText: content,
          parentCommentId: parentId,
        })
        return NextResponse.json({
          action: 'commented',
          message: 'Comment added successfully',
          comment_id: (commentResult as { commentId?: string })?.commentId,
        })
      }
      case 'share': {
        await fetchMutation(api.queries.engagement.shareEntity, { entityType, entityId })
        return NextResponse.json({
          action: 'shared',
          message: 'Share functionality coming soon',
        })
      }
      case 'bookmark': {
        await fetchMutation(api.queries.engagement.bookmarkEntity, { entityType, entityId })
        return NextResponse.json({
          action: 'bookmarked',
          message: 'Bookmark functionality coming soon',
        })
      }
      default:
        return NextResponse.json(
          { error: 'Invalid engagement type. Supported types: like, comment, share, bookmark' },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('POST /api/engagement error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}