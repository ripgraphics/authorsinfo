'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export interface CreateGroupParams {
  name: string
  description?: string | null
  is_private?: boolean
  is_discoverable?: boolean
  join_method?: 'open' | 'approval' | 'invite_only'
  tags?: string[] | null
  category?: string | null
  location?: string | null
  cover_image_url?: string | null
  avatar_url?: string | null
  settings?: Record<string, any>
}

export interface CreateGroupResult {
  success: boolean
  group?: any
  error?: string
  warnings?: string[]
  removedColumns?: string[]
}

/**
 * Create a new group with schema validation
 * Automatically adds creator as owner member
 */
export async function createGroupWithValidation(
  params: CreateGroupParams
): Promise<CreateGroupResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    if (!params.name || params.name.trim().length === 0) {
      return { success: false, error: 'Group name is required' }
    }

    if (params.name.length > 255) {
      return { success: false, error: 'Group name must be 255 characters or less' }
    }

    const result = await fetchMutation(api.mutations.groups.createGroup, {
      name: params.name.trim(),
      description: params.description?.trim(),
      isPrivate: params.is_private ?? false,
      isDiscoverable: params.is_discoverable ?? true,
      joinMethod: params.join_method ?? 'open',
      tags: params.tags ?? undefined,
      category: params.category ?? undefined,
      location: params.location ?? undefined,
      coverImageUrl: params.cover_image_url ?? undefined,
      avatarUrl: params.avatar_url ?? undefined,
      settings: params.settings ?? {},
    }) as any

    revalidatePath('/groups')

    return {
      success: true,
      group: result.group,
    }
  } catch (error) {
    console.error('Unexpected error creating group:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    }
  }
}
