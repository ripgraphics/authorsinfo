import { convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import type { Database } from '@/types/database'

export interface UserWithRole {
  id: string
  email?: string
  name?: string
  role?: string
}

/**
 * Check if a user has admin or super admin privileges — backed by Convex.
 */
export async function isUserAdmin(userId?: string): Promise<boolean> {
  if (!userId) return false
  try {
    // First check via Convex isAdmin (reads from users table directly)
    const isAdmin = await convexQuery<boolean>(api.queries.admin.isAdmin, {})
    if (isAdmin) return true
    // Fallback: look up profile in users table for role field
    const result = await convexQuery<any | null>(api.queries.users.getUser, { id: userId })
    return result?.role === 'admin' || result?.role === 'super_admin'
  } catch (error) {
    console.error('Error checking admin status:', error)
    return false
  }
}

/**
 * Check if a user has super admin privileges — backed by Convex.
 */
export async function isUserSuperAdmin(userId?: string): Promise<boolean> {
  if (!userId) return false
  try {
    const result = await convexQuery<any | null>(api.queries.users.getUser, { id: userId })
    return result?.role === 'super_admin'
  } catch (error) {
    console.error('Error checking super admin status:', error)
    return false
  }
}

/**
 * Get the user's role — backed by Convex.
 */
export async function getUserRole(userId?: string): Promise<string> {
  if (!userId) return 'user'
  try {
    const result = await convexQuery<any | null>(api.queries.users.getUser, { id: userId })
    return (result as any)?.role || 'user'
  } catch (error) {
    console.error('Error getting user role:', error)
    return 'user'
  }
}

/**
 * Check if a user can edit an entity based on ownership or admin privileges.
 * Uses Convex for admin check; entity-ownership checks are not yet available via Convex.
 */
export async function canUserEditEntity(
  userId?: string,
  entityType?: string,
  entityId?: string,
  entityData?: any
): Promise<boolean> {
  if (!userId) return false
  try {
    // Admins can edit everything
    const isAdmin = await isUserAdmin(userId)
    if (isAdmin) return true

    if (!entityType || !entityId) return false

    // Entity-ownership checks require direct DB access — pending Convex migration
    // For now, fall back to entityData heuristics
    if (entityData) {
      if (entityData.created_by === userId) return true
      if (entityData.user_id === userId) return true
      if (entityData.owner_id === userId) return true
    }
    return false
  } catch (error) {
    console.error('Error checking edit permissions:', error)
    return false
  }
}
