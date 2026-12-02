import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { getUserIdFromPermalinkServer } from '@/lib/utils/profile-url-server'
import { isBlockedByEitherUser } from '@/lib/messaging/blocking'
import { createServerActionClientAsync } from '@/lib/supabase/client-helper'

export async function POST(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const entityId = typeof body.entityId === 'string' ? body.entityId : ''
    const targetType = typeof body.targetType === 'string' ? body.targetType : ''

    if (!entityId || !targetType) {
      return NextResponse.json({ error: 'entityId and targetType are required' }, { status: 400 })
    }

    let actualEntityId = entityId
    if (targetType === 'user') {
      const userUUID = await getUserIdFromPermalinkServer(entityId)
      if (!userUUID) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }
      actualEntityId = userUUID
    }

    if (targetType === 'user' && auth.context.user.id === actualEntityId) {
      return NextResponse.json({ error: 'You cannot follow yourself' }, { status: 400 })
    }

    if (targetType === 'user') {
      const supabase = await createServerActionClientAsync()
      const hasUser = { id: auth.context.user.id } as any
      const blocked = await isBlockedByEitherUser(
        { user: hasUser, supabase } as Parameters<typeof isBlockedByEitherUser>[0],
        actualEntityId
      )
      if (blocked) {
        return NextResponse.json({ error: 'This user is unavailable', code: 'blocked_user' }, { status: 403 })
      }
    }

    await fetchMutation(api.mutations.follows.followEntity, {
      followingId: actualEntityId,
      targetType,
    })

    return NextResponse.json({ success: true, message: 'Successfully followed entity' })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg.includes('Already following')) {
      return NextResponse.json({ error: 'Already following this entity' }, { status: 400 })
    }
    console.error('POST /api/follow error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const entityId = typeof body.entityId === 'string' ? body.entityId : ''
    const targetType = typeof body.targetType === 'string' ? body.targetType : ''

    if (!entityId || !targetType) {
      return NextResponse.json({ error: 'entityId and targetType are required' }, { status: 400 })
    }

    let actualEntityId = entityId
    if (targetType === 'user') {
      const userUUID = await getUserIdFromPermalinkServer(entityId)
      if (!userUUID) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }
      actualEntityId = userUUID
    }

    await fetchMutation(api.mutations.follows.unfollowEntity, {
      followingId: actualEntityId,
      targetType,
    })

    return NextResponse.json({ success: true, message: 'Successfully unfollowed entity' })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg.includes('Not following')) {
      return NextResponse.json({ error: 'Not following this entity' }, { status: 400 })
    }
    console.error('DELETE /api/follow error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const entityId = searchParams.get('entityId')
  const targetType = searchParams.get('targetType')

  if (!entityId || !targetType) {
    return NextResponse.json(
      { error: 'entityId and targetType are required' },
      { status: 400, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  }

  try {
    const auth = await requireConvexUser()
    if (!auth.ok) {
      return NextResponse.json({ isFollowing: false }, { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } })
    }

    let actualEntityId = entityId
    if (targetType === 'user') {
      const userUUID = await getUserIdFromPermalinkServer(entityId)
      if (!userUUID) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }
      actualEntityId = userUUID
    }

    const result = await fetchQuery(api.mutations.follows.isFollowing, {
      followingId: actualEntityId,
      targetType,
    })
    return NextResponse.json(
      { isFollowing: !!result?.isFollowing },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (error) {
    console.error('GET /api/follow error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}