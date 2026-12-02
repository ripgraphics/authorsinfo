'use server'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

export async function leaveGroup(groupId: string) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) return { success: false, error: 'Authentication required' }
    await fetchMutation(api.mutations.groups.leaveGroup, { groupId })
    revalidatePath(`/groups/${groupId}`)
    return { success: true }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Internal server error' }
  }
}

