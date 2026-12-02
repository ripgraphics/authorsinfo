import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

export async function POST(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const content = typeof body.content === 'string' ? body.content : ''
    const entityId = typeof body.entity_id === 'string' ? body.entity_id : ''
    const entityType = typeof body.entity_type === 'string' ? body.entity_type : ''
    const parentId = typeof body.parent_comment_id === 'string' ? body.parent_comment_id : undefined
    const userIdFromBody = typeof body.user_id === 'string' ? body.user_id : undefined

    if (!content || !entityId || !entityType) {
      return NextResponse.json(
        { error: 'content, entity_id, and entity_type are required' },
        { status: 400 }
      )
    }

    // User-mismatch guard mirrors original Supabase behaviour.
    const serverUserId = auth.context.user.id
    if (userIdFromBody && userIdFromBody !== serverUserId) {
      return NextResponse.json(
        { error: 'You can only post comments as yourself' },
        { status: 403 }
      )
    }

    const result = await fetchMutation(api.mutations.comments.createComment, {
      content,
      entityId,
      entityType,
      parentId,
    })
    if (!result?.success) {
      throw new Error('Failed to create comment')
    }

    return NextResponse.json({
      success: true,
      message: 'Comment created successfully',
      comment_id: result.commentId,
    })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg === 'Parent comment not found') {
      return NextResponse.json({ error: 'Parent comment not found' }, { status: 404 })
    }
    if (msg === 'Authentication required' || msg === 'User not found') {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }
    console.error('POST /api/comments error:', error)
    return NextResponse.json({ error: 'Failed to create comment', details: msg }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const effectiveEntityId = searchParams.get('entity_id') || searchParams.get('post_id')
    if (!effectiveEntityId) {
      return NextResponse.json({ error: 'entity_id or post_id is required' }, { status: 400 })
    }
    const entityType = searchParams.get('entity_type') || undefined
    const limit = Math.min(Math.max(Number(searchParams.get('limit') ?? 50), 1), 500)
    const offset = Math.max(Number(searchParams.get('offset') ?? 0), 0)

    const result = await fetchQuery(api.queries.comments.listComments, {
      entityId: effectiveEntityId,
      entityType,
      limit,
      offset,
    })

    const comments = Array.isArray(result?.comments) ? result.comments : []
    return NextResponse.json({
      success: true,
      data: comments,
      count: comments.length,
      total_count: result?.total_count ?? comments.length,
      limit,
      offset,
    })
  } catch (error) {
    console.error('GET /api/comments error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}