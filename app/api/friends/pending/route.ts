import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

/**
 * GET /api/friends/pending
 *
 * Pending friend requests received by a user. Backed by Convex; Supabase is
 * decommissioned. The caller passes `?userId=` (the client already knows the
 * signed-in user from Convex auth). When no user is supplied we return an empty
 * result with 200 so polling clients do not spam 401s.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '20', 10)

    if (!userId) {
      return NextResponse.json({ requests: [], pendingRequests: [], count: 0, total: 0 })
    }

    const result = await fetchQuery(api.queries.friends.getPendingFriends, {
      userId,
      page,
      limit,
    })

    return NextResponse.json({
      requests: result.requests ?? [],
      pendingRequests: result.requests ?? [],
      count: result.count ?? 0,
      total: result.count ?? 0,
    })
  } catch (error) {
    console.error('Error fetching pending friend requests:', error)
    return NextResponse.json({ requests: [], pendingRequests: [], count: 0, total: 0 })
  }
}