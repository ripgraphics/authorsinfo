/**
 * Dynamic Shelf Routes (Convex-backed).
 * GET    /api/shelves/:id - Get shelf details with books
 * PATCH  /api/shelves/:id - Update shelf metadata
 * DELETE /api/shelves/:id - Delete shelf
 * POST   /api/shelves/:id - Add book to shelf
 *
 * Shelf rows live in Convex: ids are Convex _ids, or synthesized
 * `default-<ownerKey>-<status>` ids for default shelves (minted by
 * `queries.shelves.listShelves`). Reads pass the optional viewer so
 * owner/privacy rules apply; writes forward the caller's access token because
 * `fetchMutation` does not forward cookies.
 */

import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { NextRequest, NextResponse } from 'next/server'
import { getOptionalConvexUser, requireConvexUser } from '@/lib/auth/convex-ssr'
import { convexErrorResponse, nextErrorResponse } from '@/lib/error-handler'

export const dynamic = 'force-dynamic'

/** The camelCase shelf entry shape used by the shelf store and list views. */
function shelfEntry(shelf: any) {
  return {
    id: shelf.id,
    name: shelf.name,
    description: shelf.description ?? null,
    icon: shelf.icon ?? null,
    color: shelf.color ?? null,
    isDefault: shelf.is_default ?? false,
    isPublic: shelf.is_public ?? true,
    displayOrder: shelf.display_order ?? 0,
    userId: shelf.user_id ?? null,
    createdAt: shelf.created_at ?? null,
    updatedAt: shelf.updated_at ?? null,
    books: shelf.books ?? [],
    bookCount: shelf.bookCount ?? 0,
    pagination: shelf.pagination ?? null,
  }
}

// GET /api/shelves/:id - Get shelf details with books (paginated)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const url = new URL(request.url)
    const skip = parseInt(url.searchParams.get('skip') || '0')
    const take = Math.min(parseInt(url.searchParams.get('take') || '20'), 100)

    // Public read: the viewer is optional and only applies owner/privacy rules.
    const viewer = await getOptionalConvexUser()
    const shelf = await fetchQuery(api.queries.shelves.getShelfById, {
      shelfId: id,
      skip,
      take,
      viewerId: viewer?.user.id,
    })

    if (!shelf) {
      return NextResponse.json({ error: 'Shelf not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: shelfEntry(shelf) })
  } catch (error) {
    return nextErrorResponse(error, 'Failed to fetch shelf')
  }
}

// PATCH /api/shelves/:id - Update shelf metadata
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const body = await request.json()
    await fetchMutation(
      api.mutations.shelves.updateShelf,
      {
        shelfId: id,
        name: typeof body.name === 'string' ? body.name : undefined,
        description: typeof body.description === 'string' ? body.description : undefined,
        icon: typeof body.icon === 'string' ? body.icon : undefined,
        color: typeof body.color === 'string' ? body.color : undefined,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : undefined,
        isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : undefined,
      },
      { token: authResult.context.accessToken }
    )

    // Return the refreshed entry so callers can update their list in place.
    const viewer = await getOptionalConvexUser()
    const shelf = await fetchQuery(api.queries.shelves.getShelfById, {
      shelfId: id,
      skip: 0,
      take: 0,
      viewerId: viewer?.user.id,
    })
    if (!shelf) {
      return NextResponse.json({ error: 'Shelf not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: shelfEntry(shelf) })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to update shelf')
  }
}

// DELETE /api/shelves/:id - Delete shelf
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    await fetchMutation(
      api.mutations.shelves.deleteShelf,
      { shelfId: id },
      { token: authResult.context.accessToken }
    )

    return NextResponse.json({
      success: true,
      message: 'Shelf deleted successfully',
    })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to delete shelf')
  }
}

// POST /api/shelves/:id - Add book to shelf
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const body = await request.json()
    const { bookId, displayOrder, readingStatus, currentPage } = body

    if (!bookId || typeof bookId !== 'string') {
      return NextResponse.json({ error: 'Book ID is required' }, { status: 400 })
    }

    await fetchMutation(
      api.mutations.shelves.addBookToShelf,
      {
        shelfId: id,
        bookId,
        displayOrder: typeof displayOrder === 'number' ? displayOrder : undefined,
        readingStatus: typeof readingStatus === 'string' ? readingStatus : undefined,
        currentPage: typeof currentPage === 'number' ? currentPage : undefined,
      },
      { token: authResult.context.accessToken }
    )

    return NextResponse.json({
      success: true,
      data: { shelfId: id, bookId },
    })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to add book to shelf')
  }
}