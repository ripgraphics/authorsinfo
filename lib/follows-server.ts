import {
  getFollowTargetTypes as getFollowTargetTypesConvex,
  getFollowTargetType as getFollowTargetTypeConvex,
  getFollowersCount as getFollowersCountConvex,
  getMutualFriendsCount as getMutualFriendsCountConvex,
  getFollowers as getFollowersConvex,
} from '@/lib/follows-convex'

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
  return getFollowTargetTypesConvex()
}

/**
 * Get a specific target type by name — Convex-backed.
 * Mirrors legacy `getFollowTargetType(name)`.
 */
export async function getFollowTargetType(
  name: FollowTargetType
): Promise<FollowTargetTypeData | null> {
  return getFollowTargetTypeConvex(name)
}

/**
 * Get followers count for an entity — Convex-backed.
 * Mirrors legacy `getFollowersCount(followingId, targetType)`.
 */
export async function getFollowersCount(
  followingId: string | number,
  targetType: FollowTargetType
): Promise<number> {
  return getFollowersCountConvex(followingId, targetType)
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
  return getMutualFriendsCountConvex(followingId, targetType, currentUserId)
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
  return getFollowersConvex(followingId, targetType, page, limit)
}
