import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

/**
 * GET /api/friends/list
 *
 * Accepted friends for a user. Backed by Convex; Supabase is decommissioned.
 * Accepts `?userId=` (the client knows the signed-in user from Convex auth).
 * Returns an empty list with 200 when no user is supplied to avoid 401 storms.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '20', 10)

    if (!userId) {
      return NextResponse.json({ friends: [], users: [], count: 0, total: 0, page, limit })
    }

    const result = await fetchQuery(api.queries.friends.getFriends, {
      userId,
      page,
      limit,
    })

    return NextResponse.json({
      friends: result.friends ?? [],
      users: result.friends ?? [],
      count: result.count ?? 0,
      total: result.count ?? 0,
      page,
      limit,
    })
  } catch (error) {
    console.error('Error fetching friends:', error)
    return NextResponse.json({ friends: [], users: [], count: 0, total: 0 })
  }
}