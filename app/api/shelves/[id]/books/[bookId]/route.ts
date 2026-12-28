/**
 * Shelf Books Management Routes (Convex-backed).
 * POST   /api/shelves/:id/books/:bookId - Add book to shelf
 * DELETE /api/shelves/:id/books/:bookId - Remove book from shelf
 * PATCH  /api/shelves/:id/books/:bookId - Update book position
 *
 * Mutations enforce shelf ownership themselves; these handlers only forward
 * the caller's access token (fetchMutation does not forward cookies).
 */

import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { NextRequest, NextResponse } from 'next/server'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { convexErrorResponse } from '@/lib/error-handler'

export const dynamic = 'force-dynamic'

// POST /api/shelves/:id/books/:bookId - Add book to shelf
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; bookId: string }> }
) {
  try {
    const { id, bookId } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const body = await request.json().catch(() => ({}))
    await fetchMutation(
      api.mutations.shelves.addBookToShelf,
      {
        shelfId: id,
        bookId,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : undefined,
        readingStatus: typeof body.readingStatus === 'string' ? body.readingStatus : undefined,
        currentPage: typeof body.currentPage === 'number' ? body.currentPage : undefined,
      },
      { token: authResult.context.accessToken }
    )

    return NextResponse.json(
      { success: true, data: { shelfId: id, bookId } },
      { status: 201 }
    )
  } catch (error) {
    return convexErrorResponse(error, 'Failed to add book to shelf')
  }
}

// DELETE /api/shelves/:id/books/:bookId - Remove book from shelf
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; bookId: string }> }
) {
  try {
    const { id, bookId } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    await fetchMutation(
      api.mutations.shelves.removeBookFromShelf,
      { shelfId: id, bookId },
      { token: authResult.context.accessToken }
    )

    return NextResponse.json({
      success: true,
      message: 'Book removed from shelf',
    })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to remove book from shelf')
  }
}

// PATCH /api/shelves/:id/books/:bookId - Update book position
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; bookId: string }> }
) {
  try {
    const { id, bookId } = await params
    const authResult = await requireConvexUser()
    if (!authResult.ok) {
      return authResult.response
    }

    const body = await request.json()
    if (typeof body.displayOrder !== 'number') {
      return NextResponse.json(
        { error: 'Display order is required' },
        { status: 400 }
      )
    }

    await fetchMutation(
      api.mutations.shelves.updateBookPosition,
      { shelfId: id, bookId, displayOrder: body.displayOrder },
      { token: authResult.context.accessToken }
    )

    return NextResponse.json({
      success: true,
      data: { shelfId: id, bookId, displayOrder: body.displayOrder },
    })
  } catch (error) {
    return convexErrorResponse(error, 'Failed to update book position')
  }
}
