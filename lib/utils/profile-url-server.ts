import { getUserByPermalinkOrIdFromConvex } from '@/lib/convex-server'

/**
 * Converts a permalink or UUID to a UUID for database queries (server-side)
 * Use this in API endpoints when you need to convert permalinks to UUIDs
 */
export async function getUserIdFromPermalinkServer(identifier: string): Promise<string | null> {
  try {
    const user = await getUserByPermalinkOrIdFromConvex(identifier)
    return user?.supabaseId ?? user?._id ?? null
  } catch (error) {
    console.error('Error converting permalink to UUID:', error)
    return null
  }
}
