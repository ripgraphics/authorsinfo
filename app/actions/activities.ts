'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export interface CreateActivityParams {
  activity_type: string
  entity_type?: string
  entity_id?: string
  is_public?: boolean
  metadata?: Record<string, any>
  group_id?: string
  book_id?: string
  author_id?: string
  event_id?: string
}

export interface Activity {
  id: string
  user_id: string
  activity_type: string
  entity_type: string
  entity_id: string
  is_public: boolean
  metadata: any
  created_at: string
  user_name: string
  user_avatar_url?: string
  like_count: number
  comment_count: number
  is_liked: boolean
}

export interface ActivityEngagement {
  likes: Array<{
    id: string
    user_id: string
    user_name: string
    user_avatar_url?: string
    created_at: string
  }>
  comments: Array<{
    id: string
    user_id: string
    user_name: string
    user_avatar_url?: string
    comment_text: string
    created_at: string
    updated_at: string
  }>
}

/**
 * Create a new activity
 */
export async function createActivity(params: CreateActivityParams): Promise<{
  success: boolean
  activity?: Activity
  error?: string
}> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    if (!params.activity_type) {
      return { success: false, error: 'Activity type is required' }
    }

    await fetchMutation(api.mutations.activities.createActivity, {
      activityType: params.activity_type,
      entityType: params.entity_type,
      entityId: params.entity_id,
      isPublic: params.is_public,
      metadata: params.metadata,
      groupId: params.group_id,
      bookId: params.book_id,
      authorId: params.author_id,
      eventId: params.event_id,
    })

    // Revalidate relevant paths
    revalidatePath('/feed')
    revalidatePath(`/profile/${authResult.context.user.id}`)
    if (params.group_id) {
      revalidatePath(`/groups/${params.group_id}`)
    }

    return { success: true }
  } catch (error) {
    console.error('Unexpected error creating activity:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Get user-specific feed activities
 */
export async function getUserFeedActivities(
  limit = 20,
  offset = 0
): Promise<{
  success: boolean
  activities?: Activity[]
  error?: string
  hasMore?: boolean
}> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const result = await fetchQuery(api.queries.activities.getUserFeedActivities, {
      userId: authResult.context.user.id,
      limit,
      offset,
    }) as any

    const activities = result?.activities || []
    const hasMore = result?.hasMore ?? false

    return { success: true, activities, hasMore }
  } catch (error) {
    console.error('Unexpected error fetching user activities:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Get public feed activities
 */
export async function getPublicFeedActivities(
  limit = 20,
  offset = 0
): Promise<{
  success: boolean
  activities?: Activity[]
  error?: string
  hasMore?: boolean
}> {
  try {
    const authResult = await requireConvexUser()
    const currentUserId = authResult.ok ? authResult.context.user.id : undefined

    const result = await fetchQuery(api.queries.activities.getPublicFeedActivities, {
      currentUserId,
      limit,
      offset,
    }) as any

    const activities = result?.activities || []
    const hasMore = result?.hasMore ?? false

    return { success: true, activities, hasMore }
  } catch (error) {
    console.error('Unexpected error fetching public activities:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Toggle like on an activity
 */
export async function toggleActivityLike(activityId: string): Promise<{
  success: boolean
  result?: {
    action: string
    like_count: number
    is_liked: boolean
  }
  error?: string
}> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const result = await fetchMutation(api.mutations.activities.toggleActivityLike, { activityId }) as any

    revalidatePath('/feed')
    revalidatePath(`/profile/${authResult.context.user.id}`)

    return { success: true, result: result.result }
  } catch (error) {
    console.error('Unexpected error toggling like:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Add a comment to an activity
 */
export async function addActivityComment(
  activityId: string,
  commentText: string
): Promise<{
  success: boolean
  result?: {
    comment_id: string
    comment_count: number
  }
  error?: string
}> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    if (!commentText || commentText.trim().length === 0) {
      return { success: false, error: 'Comment text is required' }
    }

    const result = await fetchMutation(api.mutations.activities.addActivityComment, {
      activityId,
      commentText: commentText.trim(),
    }) as any

    revalidatePath('/feed')
    revalidatePath(`/profile/${authResult.context.user.id}`)

    return { success: true, result: result.result }
  } catch (error) {
    console.error('Unexpected error adding comment:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Get engagement data for an activity (likes and comments)
 */
export async function getActivityEngagement(activityId: string): Promise<{
  success: boolean
  engagement?: ActivityEngagement
  error?: string
}> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const result = await fetchQuery(api.queries.activities.getActivityEngagement, { activityId }) as any
    return { success: true, engagement: result?.engagement }
  } catch (error) {
    console.error('Unexpected error fetching engagement:', error)
    return { success: false, error: 'Internal server error' }
  }
}

/**
 * Create common activity types
 */
export const ActivityTypes = {
  // User activities
  PROFILE_UPDATED: 'profile_updated',
  USER_JOINED: 'user_joined',

  // Book activities
  BOOK_ADDED: 'book_added',
  BOOK_UPDATED: 'book_updated',
  BOOK_REVIEWED: 'book_reviewed',
  BOOK_RATED: 'book_rated',
  READING_PROGRESS: 'reading_progress',

  // Author activities
  AUTHOR_CREATED: 'author_created',
  AUTHOR_UPDATED: 'author_updated',

  // Publisher activities
  PUBLISHER_CREATED: 'publisher_created',
  PUBLISHER_UPDATED: 'publisher_updated',

  // Group activities
  GROUP_CREATED: 'group_created',
  GROUP_JOINED: 'group_joined',
  GROUP_LEFT: 'group_left',

  // Photo album activities
  ALBUM_CREATED: 'album_created',
  ALBUM_UPDATED: 'album_updated',
  PHOTO_ADDED: 'photo_added',

  // Event activities
  EVENT_CREATED: 'event_created',
  EVENT_JOINED: 'event_joined',
  EVENT_LEFT: 'event_left',
} as const

/**
 * Helper function to create a book-related activity
 */
export async function createBookActivity(
  bookId: string,
  activityType: string,
  metadata?: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  return createActivity({
    activity_type: activityType,
    entity_type: 'book',
    entity_id: bookId,
    book_id: bookId,
    metadata: metadata || {},
  })
}

/**
 * Helper function to create a group-related activity
 */
export async function createGroupActivity(
  groupId: string,
  activityType: string,
  metadata?: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  return createActivity({
    activity_type: activityType,
    entity_type: 'group',
    entity_id: groupId,
    group_id: groupId,
    metadata: metadata || {},
  })
}
