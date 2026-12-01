import { convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

export type FollowTargetType = 'user' | 'book' | 'author' | 'publisher' | 'group'

interface FollowTargetTypeData {
  id: string
  name: string
  description: string | null
}

interface UserFollowData {
  id: string
  name: string
  email: string
  permalink: string | null
  avatar_url: string | null
  followers_count: number
  friends_count: number
  books_read_count: number
  followSince: string | null
}

/**
 * Get all available target types — Convex-backed.
 * Mirrors legacy `getFollowTargetTypes()`.
 */
export async function getFollowTargetTypes(): Promise<FollowTargetTypeData[]> {
  try {
    const rows = await convexQuery<FollowTargetTypeData[]>(
      api.queries.follows.listFollowTargetTypes,
      {}
    )
    return rows || []
  } catch (error) {
    console.error('Error fetching follow target types:', error)
    return []
  }
}

/**
 * Get a specific target type by name — Convex-backed.
 * Mirrors legacy `getFollowTargetType(name)`.
 */
export async function getFollowTargetType(
  name: FollowTargetType
): Promise<FollowTargetTypeData | null> {
  try {
    const row = await convexQuery<FollowTargetTypeData | null>(
      api.queries.follows.getFollowTargetTypeByName,
      { name }
    )
    return row ?? null
  } catch (error) {
    console.error(`Error fetching follow target type ${name}:`, error)
    return null
  }
}

/**
 * Get followers count for an entity — Convex-backed.
 * Mirrors legacy `getFollowersCount(followingId, targetType)`.
 */
export async function getFollowersCount(
  followingId: string | number,
  targetType: FollowTargetType
): Promise<number> {
  try {
    const { count } = await convexQuery<{ count: number }>(
      api.queries.follows.countFollows,
      { followingId: String(followingId) }
    )
    return count || 0
  } catch (error) {
    console.error('Error getting followers count:', error)
    return 0
  }
}

/**
 * Get mutual friends count — Convex-backed.
 * Mirrors legacy `getMutualFriendsCount(followingId, targetType, currentUserId)`.
 */
export async function getMutualFriendsCount(
  followingId: string | number,
  targetType: FollowTargetType,
  currentUserId: string | null
): Promise<number> {
  if (!currentUserId) return 0
  try {
    const { count } = await convexQuery<{ count: number }>(
      api.queries.follows.countMutualFriends,
      { followingId: String(followingId), currentUserId }
    )
    return count || 0
  } catch (error) {
    console.error('Error getting mutual friends count:', error)
    return 0
  }
}

/**
 * Get followers for an entity with pagination — Convex-backed.
 * Mirrors legacy `getFollowers(followingId, targetType, page, limit)`.
 */
export async function getFollowers(
  followingId: string | number,
  targetType: FollowTargetType,
  page = 1,
  limit = 10
): Promise<{ followers: UserFollowData[]; count: number }> {
  try {
    const result = await convexQuery<{
      followers: UserFollowData[]
      count: number
      page: number
      limit: number
    }>(api.queries.follows.listFollowersRich, {
      followingId: String(followingId),
      page,
      limit,
    })
    return {
      followers: result.followers || [],
      count: result.count || 0,
    }
  } catch (error) {
    console.error('Error getting follows:', error)
    return { followers: [], count: 0 }
  }
}
