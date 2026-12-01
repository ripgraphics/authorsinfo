import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

/**
 * GET /api/friends/suggestions
 *
 * Friend suggestions for a user. Backed by Convex; Supabase is decommissioned.
 * Accepts `?userId=`. Returns an empty list with 200 when no user is supplied
 * so the client does not poll into 401s.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const limit = parseInt(searchParams.get('limit') || '10', 10)

    if (!userId) {
      return NextResponse.json({ suggestions: [], users: [], count: 0 })
    }

    // Suggestions = users who are not already friends and not the caller.
    const [allUsers, existingFriends] = await Promise.all([
      fetchQuery(api.queries.users.listUsers, {}),
      fetchQuery(api.queries.friends.getFriends, { userId, page: 1, limit: 500 }),
    ])

    const friendIds = new Set(
      (existingFriends.friends ?? []).map((entry: any) => entry?.friend?.id).filter(Boolean)
    )

    const suggestions = (allUsers ?? [])
      .filter((user: any) => {
        const id = user.supabaseId ?? user._id
        return id !== userId && !friendIds.has(id)
      })
      .slice(0, limit)
      .map((user: any) => ({
        id: user.supabaseId ?? user._id,
        name: user.name ?? user.email ?? 'Unknown User',
        email: user.email ?? '',
        permalink: user.permalink ?? null,
        avatar_url: user.avatar_url ?? null,
      }))

    return NextResponse.json({
      suggestions,
      users: suggestions,
      count: suggestions.length,
    })
  } catch (error) {
    console.error('Error fetching friend suggestions:', error)
    return NextResponse.json({ suggestions: [], users: [], count: 0 })
  }
}