'use client'

import { useCallback } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { convex } from '@/lib/convex-client'
import { api } from '../convex/_generated/api'

/**
 * Client-side follow state backed by Convex (Phase 2).
 *
 * Replaces the Supabase RPCs (`check_existing_follow`, `insert_follow_record`,
 * `delete_follow_record`, `check_is_following`) and the `/api/follow` fetch.
 * The shared `convex` client is wrapped by `ConvexAuthProvider`, so it sends
 * the user's access token automatically — no token plumbing needed.
 */
export function useFollow(followingId: string, targetType: string) {
  const follow = useMutation(api.mutations.follows.followEntity)
  const unfollow = useMutation(api.mutations.follows.unfollowEntity)
  // Skip the status query when there is no entity to resolve (avoids a wasted
  // query and keeps the arg a valid `v.string()`).
  const status = useQuery(api.mutations.follows.isFollowing,
    followingId ? { followingId, targetType } : "skip"
  )

  const isFollowing = status?.isFollowing ?? false

  const toggle = useCallback(async () => {
    if (isFollowing) {
      await unfollow({ followingId, targetType })
    } else {
      await follow({ followingId, targetType })
    }
  }, [isFollowing, followingId, targetType, follow, unfollow])

  return { isFollowing, follow, unfollow, toggle, statusLoading: status === undefined }
}

/**
 * Unfollow an entity (client-side, no local state — the isFollowing query
 * updates reactively).
 */
export function useUnfollow() {
  const unfollow = useMutation(api.mutations.follows.unfollowEntity)
  return (followingId: string, targetType: string) =>
    unfollow({ followingId, targetType })
}

/**
 * Read-only variant for status checks (e.g. page-level "following?" lookups).
 */
export function useIsFollowing(followingId: string, targetType: string) {
  return useQuery(api.mutations.follows.isFollowing,
    followingId ? { followingId, targetType } : "skip"
  )
}

// Re-export the client so consumers that need imperative calls can grab it.
export { convex }
