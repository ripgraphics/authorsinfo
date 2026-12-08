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
    const {
      name,
      description,
      entityId,
      entityType,
      isPublic,
      monetizationEnabled,
      premiumContent,
      communityFeatures,
      aiEnhanced,
      analyticsEnabled,
      metadata,
    } = body as {
      name: string
      description?: string
      entityId: string
      entityType: string
      isPublic?: boolean
      monetizationEnabled?: boolean
      premiumContent?: boolean
      communityFeatures?: boolean
      aiEnhanced?: boolean
      analyticsEnabled?: boolean
      metadata?: Record<string, any>
    }

    if (!name || !entityId || !entityType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const result = await fetchMutation(api.mutations.createAlbum, {
      name,
      description,
      entityId,
      entityType,
      ownerId: authResult.context.user.id,
      isPublic,
      monetizationEnabled,
      premiumContent,
      communityFeatures,
      aiEnhanced,
      analyticsEnabled,
      metadata,
    })

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    console.error('[API] Error creating album:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
