'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export interface FollowResponse {
  success: boolean
  error?: string
  isFollowing?: boolean
}

export async function followEntity(
  followingId: string | number,
  targetType: string
): Promise<FollowResponse> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const followingIdStr = typeof followingId === 'string' ? followingId : followingId.toString()

    const result = await fetchMutation(api.mutations.follows.followEntity, {
      followingId: followingIdStr,
      targetType,
    })

    revalidatePath('/profile/[id]', 'page')
    revalidatePath('/books/[id]', 'page')

    return { success: true }
  } catch (error: any) {
    console.error('Server: Error following entity:', error)
    return { success: false, error: error?.message || 'An unexpected error occurred' }
  }
}

export async function unfollowEntity(
  followingId: string | number,
  targetType: string
): Promise<FollowResponse> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const followingIdStr = typeof followingId === 'string' ? followingId : followingId.toString()

    const result = await fetchMutation(api.mutations.follows.unfollowEntity, {
      followingId: followingIdStr,
      targetType,
    })

    revalidatePath('/profile/[id]', 'page')
    revalidatePath('/books/[id]', 'page')

    return { success: true }
  } catch (error: any) {
    console.error('Server: Error unfollowing entity:', error)
    return { success: false, error: error?.message || 'An unexpected error occurred' }
  }
}

export async function isFollowing(
  followingId: string | number,
  targetType: string
): Promise<FollowResponse> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: true, isFollowing: false }

    const followingIdStr = typeof followingId === 'string' ? followingId : followingId.toString()

    // Get current user to find their userId
    const currentUser = await fetchQuery(api.auth.getCurrentUser, {})
    const userId = currentUser?.supabaseId ?? currentUser?.userId

    const result = await fetchQuery(api.queries.follows.checkFollowStatus, {
      entityId: followingIdStr,
      entityType: targetType,
      userId: userId,
    })

    return { success: true, isFollowing: result.isFollowing }
  } catch (error: any) {
    console.error('Server: Error checking follow status:', error)
    return {
      success: false,
      error: error?.message || 'An unexpected error occurred',
      isFollowing: false,
    }
  }
}
