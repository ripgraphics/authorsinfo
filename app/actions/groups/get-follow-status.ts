'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

export interface FollowStatusResult {
  success: boolean
  isFollowing?: boolean
  error?: string
}

export async function getGroupFollowStatus(groupId: string, userId: string): Promise<FollowStatusResult> {
  try {
    await requireConvexUser()
    const followers = await fetchQuery(api.queries.follows.getFollowers, { entityType: 'group', entityId: groupId }) as any
    const isFollowing = followers?.some((f: any) => f.userId === userId || f.user_id === userId) ?? false
    return { success: true, isFollowing }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}