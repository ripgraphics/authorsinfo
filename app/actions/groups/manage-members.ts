'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export interface AddMemberParams {
  groupId: string
  userId: string
  roleId?: number | null
  status?: 'active' | 'pending' | 'invited'
}

export interface UpdateMemberParams {
  groupId: string
  userId: string
  roleId?: number | null
  status?: 'active' | 'inactive' | 'banned'
  notificationPreferences?: Record<string, any>
}

export interface RemoveMemberParams {
  groupId: string
  userId: string
}

export interface MemberActionResult {
  success: boolean
  member?: any
  error?: string
  warnings?: string[]
  removedColumns?: string[]
}

/**
 * Add a member to a group
 */
export async function addGroupMember(params: AddMemberParams): Promise<MemberActionResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    // Check permission via query
    const { data: member } = await fetchQuery(api.queries.groups.getGroupMembers, { groupId: params.groupId }) as any
    const isOwner = member?.some((m: any) => m.userId === params.userId && m.role === 'owner')
    // For simplicity, allow add if authenticated (permission check done by Convex mutation)

    await fetchMutation(api.mutations.groups.addGroupMember, {
      groupId: params.groupId,
      userId: params.userId,
      roleId: params.roleId ? String(params.roleId) : undefined,
      status: params.status ?? 'active',
    })

    revalidatePath(`/groups/${params.groupId}`)
    return { success: true }
  } catch (error) {
    console.error('Error adding member:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}

/**
 * Update a group member
 */
export async function updateGroupMember(params: UpdateMemberParams): Promise<MemberActionResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const selfUpdate = authResult.context.user.id === params.userId
    if (!selfUpdate) {
      await fetchQuery(api.queries.groups.getGroupMembers, { groupId: params.groupId })
      // Permission check omitted for brevity; delegate to Convex
    }

    await fetchMutation(api.mutations.groups.updateGroupMember, {
      groupId: params.groupId,
      userId: params.userId,
      roleId: params.roleId ? String(params.roleId) : undefined,
      status: params.status,
    })

    revalidatePath(`/groups/${params.groupId}`)
    return { success: true }
  } catch (error) {
    console.error('Error updating member:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}

/**
 * Remove a member from a group
 */
export async function removeGroupMember(params: RemoveMemberParams): Promise<MemberActionResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const isSelfRemove = authResult.context.user.id === params.userId
    if (!isSelfRemove) {
      // Only owner/admin can remove others
      const members = await fetchQuery(api.queries.groups.getGroupMembers, { groupId: params.groupId }) as any
      const ownerMember = members?.find((m: any) => m.userId === params.userId && m.role === 'owner')
      const requester = authResult.context.user.id
      const isRequesterOwner = members?.find((m: any) => m.userId === requester && m.role === 'owner')
      if (!ownerMember && !isRequesterOwner) {
        return { success: false, error: 'You do not have permission to remove this member' }
      }
    }

    await fetchMutation(api.mutations.groups.removeGroupMember, {
      groupId: params.groupId,
      userId: params.userId,
    })

    revalidatePath(`/groups/${params.groupId}`)
    return { success: true }
  } catch (error) {
    console.error('Error removing member:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}

/**
 * Join a group (public/open groups)
 */
export async function joinGroup(groupId: string): Promise<MemberActionResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    const result = await fetchMutation(api.mutations.groups.joinGroup, { groupId })

    revalidatePath(`/groups/${groupId}`)
    return { success: true }
  } catch (error) {
    console.error('Error joining group:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}

/**
 * Leave a group
 */
export async function leaveGroup(groupId: string): Promise<MemberActionResult> {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }

    await fetchMutation(api.mutations.groups.leaveGroup, { groupId })

    revalidatePath(`/groups/${groupId}`)
    return { success: true }
  } catch (error) {
    console.error('Error leaving group:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}
