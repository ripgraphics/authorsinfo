/**
 * Enterprise Link Cache
 * Multi-layer caching system using Redis and database
 * Phase 1: Enterprise Link Post Component
 */

import { redis } from '@/lib/redis'
import { randomUUID } from 'crypto'
import type { LinkPreviewMetadata, LinkPreviewCacheEntry } from '@/types/link-preview'

const CACHE_PREFIX = 'link_preview:'
const REDIS_TTL = 60 * 60 // 1 hour in seconds
const DB_CACHE_TTL = 24 * 60 * 60 * 1000 // 24 hours in milliseconds
const SUPABASE_NOT_MIGRATED = 'Link cache DB layer not yet migrated to Convex.'

/**
 * Get cache key for Redis
 */
function getCacheKey(url: string): string {
  return `${CACHE_PREFIX}${url}`
}

/**
 * Get link preview from Redis cache
 */
async function getFromRedis(url: string): Promise<LinkPreviewMetadata | null> {
  if (!redis) {
    return null
  }

  try {
    const key = getCacheKey(url)
    const cached = await redis.get<LinkPreviewCacheEntry>(key)
    
    if (cached && Date.now() < cached.expires_at) {
      return cached.metadata
    }
    
    return null
  } catch (error) {
    console.warn('[link-cache] Redis get failed:', error)
    return null
  }
}

/**
 * Store link preview in Redis cache
 */
async function setInRedis(
  url: string,
  metadata: LinkPreviewMetadata,
  ttl: number = REDIS_TTL
): Promise<void> {
  if (!redis) {
    return
  }

  try {
    const key = getCacheKey(url)
    const expiresAt = Date.now() + ttl * 1000
    
    const cacheEntry: LinkPreviewCacheEntry = {
      url,
      metadata,
      cached_at: Date.now(),
      expires_at: expiresAt,
      hit_count: 0,
    }
    
    await redis.set(key, cacheEntry, { ex: ttl })
  } catch (error) {
    console.warn('[link-cache] Redis set failed:', error)
  }
}

/**
 * Get link preview from database cache — not implemented in Convex yet.
 */
async function getFromDatabase(
  _normalizedUrl: string
): Promise<LinkPreviewMetadata | null> {
  console.warn('[link-cache] Database lookup not yet migrated to Convex:', SUPABASE_NOT_MIGRATED)
  return null
}

/**
 * Store link preview in database cache — not implemented in Convex yet.
 */
async function setInDatabase(_metadata: LinkPreviewMetadata): Promise<void> {
  console.warn('[link-cache] Database write not yet migrated to Convex:', SUPABASE_NOT_MIGRATED)
}

/**
 * Get link preview from cache (Redis first, then database)
 */
export async function getCachedPreview(
  url: string,
  normalizedUrl: string
): Promise<LinkPreviewMetadata | null> {
  // Try Redis first (fastest)
  const redisCache = await getFromRedis(url)
  if (redisCache) {
    return redisCache
  }

  // Try database (slower but persistent)
  const dbCache = await getFromDatabase(normalizedUrl)
  if (dbCache) {
    // Refresh Redis cache with database result
    await setInRedis(url, dbCache)
    return dbCache
  }

  return null
}

/**
 * Store link preview in cache (both Redis and database)
 */
export async function setCachedPreview(
  metadata: LinkPreviewMetadata
): Promise<void> {
  // Ensure metadata has an id
  const metadataWithId = {
    ...metadata,
    id: metadata.id || randomUUID(),
  }

  // Store in database (persistent)
  await setInDatabase(metadataWithId)

  // Store in Redis (fast access)
  await setInRedis(metadataWithId.url, metadataWithId)
}

/**
 * Invalidate cache for a URL — only Redis part is supported; DB part pending migration.
 */
export async function invalidateCache(url: string, _normalizedUrl: string): Promise<void> {
  // Remove from Redis
  if (redis) {
    try {
      const key = getCacheKey(url)
      await redis.del(key)
    } catch (error) {
      console.warn('[link-cache] Redis delete failed:', error)
    }
  }
  // DB invalidation skipped until Convex equivalent is available
}

/**
 * Clear expired cache entries from database — not implemented in Convex yet.
 */
export async function clearExpiredCache(): Promise<void> {
  console.warn('[link-cache] Database expiry cleanup not yet migrated to Convex.')
}
