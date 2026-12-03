import type { FollowTargetType } from './follows-server'
import { convexQuery, convexMutation } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

export interface FollowTargetTypeData {
  id: string
  name: string
  description: string | null
}

export interface FollowUser {
  id: string
  name: string | null
  email: string | null
}

export interface FollowData {
  id: string
  follower_id: string
  users: FollowUser
}

interface FollowResponse {
  success: boolean
  error?: string
  isFollowing?: boolean
}

// Get all available target types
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

// Get a specific target type by name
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

// Follow an entity
export async function followEntity(
  followingId: string | number,
  targetType: FollowTargetType
): Promise<FollowResponse> {
  try {
    await convexMutation(api.mutations.follows.followEntity, {
      followingId: String(followingId),
      targetType,
    })
    return { success: true }
  } catch (error: any) {
    console.error('Error following entity:', error)
    return {
      success: false,
      error: error?.message || 'An unexpected error occurred',
    }
  }
}

// Unfollow an entity
export async function unfollowEntity(
  followingId: string | number,
  targetType: FollowTargetType
): Promise<FollowResponse> {
  try {
    await convexMutation(api.mutations.follows.unfollowEntity, {
      followingId: String(followingId),
      targetType,
    })
    return { success: true }
  } catch (error: any) {
    console.error('Error unfollowing entity:', error)
    return { success: false, error: error?.message || 'An unexpected error occurred' }
  }
}

// Check if a user is following an entity
export async function isFollowing(followingId: string | number, targetType: FollowTargetType): Promise<boolean> {
  try {
    const result = await convexQuery<{ isFollowing: boolean }>(
      api.mutations.follows.isFollowing as never,
      { followingId: String(followingId), targetType }
    )
    return result?.isFollowing ?? false
  } catch (error) {
    console.error('Error checking follow status:', error)
    return false
  }
}

// Get followers count for an entity
export async function getFollowersCount(
  followingId: string | number,
  _targetType: FollowTargetType
): Promise<number> {
  try {
    const { count } = await convexQuery<{ count: number }>(
      api.queries.follows.countFollows,
      { followingId: String(followingId) }
    )
    return count || 0
  } catch (error) {
    console.error('Error getting followers count:', error)
    throw new Error(`Invalid target type: ${_targetType}`)
  }
}

// Get followers for an entity with pagination
export async function getFollowers(
  followingId: string | number,
  _targetType: FollowTargetType,
  page = 1,
  limit = 10
) {
  try {
    const result = await convexQuery<{
      followers: FollowData[]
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
    console.error('Error getting followers:', error)
    throw error
  }
}

// Get all entities a user is following of a specific type — not implemented in Convex
export async function getUserFollows(_targetType: FollowTargetType, _page = 1, _limit = 10) {
  throw new Error('getUserFollows not yet migrated to Convex.')
}
