/**
 * Entity Types Helper
 * Maps entity type names to entity_types.id (UUID) — now backed by Convex.
 */

import { getEntityTypeIdFromConvex } from '@/lib/convex-server'
import { convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

// Cache for entity type lookups (mirrors Convex-side cache)
const entityTypeCache = new Map<string, string>()

/**
 * Get entity_types.id (UUID) from entity type name
 * @param entityTypeName - Name like "post", "activity", "book", etc.
 * @returns UUID string from entity_types.id
 */
export async function getEntityTypeId(entityTypeName: string): Promise<string | null> {
  const normalizedName = entityTypeName.toLowerCase()
  if (normalizedName === 'book') {
    const bookPostId = await getEntityTypeIdFromConvex('Book Post')
    if (bookPostId) entityTypeCache.set(normalizedName, bookPostId)
    return bookPostId
  }
  if (normalizedName === 'activity') {
    const postId = await getEntityTypeIdFromConvex('Post')
    if (postId) entityTypeCache.set(normalizedName, postId)
    return postId
  }

  // Check local cache first
  if (entityTypeCache.has(normalizedName)) {
    return entityTypeCache.get(normalizedName) ?? null
  }

  try {
    const id = await getEntityTypeIdFromConvex(entityTypeName)
    if (id !== null) {
      entityTypeCache.set(normalizedName, id)
    }
    return id
  } catch (error) {
    console.error('❌ Exception in getEntityTypeId:', error)
    return null
  }
}

/**
 * Clear the entity type cache (useful for testing or after migrations)
 */
export function clearEntityTypeCache() {
  entityTypeCache.clear()
}
