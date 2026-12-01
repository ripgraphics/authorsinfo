import { convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

/**
 * Get friends list for a user with all stats (server-side only).
 *
 * Backed by Convex. The data previously lived in the Supabase `user_friends`
 * table; Supabase is decommissioned, so this now reads the Convex `friends`
 * table through `api.queries.friends.getFriends`.
 */
export async function getFriends(userId: string, page = 1, limit = 100) {
  try {
    const result = await convexQuery<{
      friends: any[]
      count: number
    }>(api.queries.friends.getFriends, {
      userId,
      page,
      limit,
    })
    return {
      friends: result.friends ?? [],
      count: result.count ?? 0,
    }
  } catch (error) {
    console.error('Error getting friends from Convex:', error)
    return { friends: [], count: 0 }
  }
}