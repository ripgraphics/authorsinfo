/**
 * Custom Bookshelves API (Convex-backed).
 * POST /api/shelves - Create shelf
 * GET  /api/shelves - List user's shelves
 */

import { NextResponse } from 'next/server'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { convexErrorResponse, nextErrorResponse } from '@/lib/error-handler'

// POST /api/shelves - Create a new shelf
export async function POST(request: Request) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const { name, description, icon, color, isPublic } = await request.json()

    if (!name || String(name).trim().length === 0) {
      return NextResponse.json({ error: 'Shelf name is required' }, { status: 400 })
    }
    if (String(name).length > 100) {
      return NextResponse.json(
        { error: 'Shelf name must be 100 characters or less' },
        { status: 400 },
      )
    }

    const result = await fetchMutation(
      api.mutations.shelves.createShelf,
      {
        name,
        description,
        icon,
        color,
        isPublic,
      },
      // fetchMutation does not forward cookies; the mutation resolves the
      // caller from this token.
      { token: authResult.context.accessToken }
    )
    return NextResponse.json({ success: true, data: result }, { status: 201 })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to create shelf')
  }
}

// GET /api/shelves - List user's shelves
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const targetUserId = searchParams.get('userId') || undefined
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    // Viewing a profile by id or permalink — public read, no auth needed.
    // An empty userId matches no users and yields an empty list instead of a
    // validation error (the store can call this before a target is known).
    const result = await fetchQuery(api.queries.shelves.listShelves, {
      userId: targetUserId ?? '',
      page,
      limit,
    })

    return NextResponse.json({
      success: true,
      data: result.shelves,
      pagination: {
        page,
        limit,
        total: result.count,
        totalPages: Math.ceil(result.count / limit),
        hasMore: (page - 1) * limit < result.count,
      },
    })
  } catch (error) {
    return nextErrorResponse(error, 'Failed to fetch shelves')
  }
}
