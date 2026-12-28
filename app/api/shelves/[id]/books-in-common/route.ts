/**
 * GET /api/shelves/:id/books-in-common - Books shared between a shelf and the
 * viewer (Convex-backed).
 *
 * Anonymous viewers have no books of their own, so they get the same
 * `{ count: 0 }` the query produces without a viewer — no 401 for every shelf
 * card render.
 */

import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { NextRequest, NextResponse } from 'next/server'
import { getOptionalConvexUser } from '@/lib/auth/convex-ssr'
import { nextErrorResponse } from '@/lib/error-handler'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const viewer = await getOptionalConvexUser()
    const result = viewer
      ? await fetchQuery(api.queries.shelves.getBooksInCommon, {
          shelfId: id,
          viewerId: viewer.user.id,
        })
      : { count: 0 }

    return NextResponse.json(result)
  } catch (error) {
    return nextErrorResponse(error, 'Failed to fetch books in common')
  }
}
