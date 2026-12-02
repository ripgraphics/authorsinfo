'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export interface CreateActivityParams {
  user_id: string
  activity_type: string
  visibility?: string
  content_type?: string
  text?: string
  content_summary?: string
  image_url?: string | null
  link_url?: string | null
  hashtags?: string[] | null
  data?: Record<string, any>
  entity_type?: string
  entity_id?: string
  metadata?: Record<string, any>
}

export interface CreateActivityResult {
  success: boolean
  activity?: any
  user_post_id?: string
  error?: string
}

/**
 * Create activity with schema validation — delegates to Convex mutation.
 */
export async function createActivityWithValidation(
  params: CreateActivityParams
): Promise<CreateActivityResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const userId = authResult.context.user.id

    await fetchMutation(api.mutations.activities.createActivity, {
      activityType: params.activity_type,
      entityType: params.entity_type,
      entityId: params.entity_id,
      isPublic: params.visibility !== 'private',
      metadata: params.metadata || {},
      content: params.text || params.content_summary || '',
    })

    revalidatePath('/feed')
    revalidatePath(`/profile/${userId}`)

    return { success: true }
  } catch (error) {
    console.error('Unexpected error creating activity:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    }
  }
}
