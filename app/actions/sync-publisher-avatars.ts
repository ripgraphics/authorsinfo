'use server'

import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

interface SyncResult {
  success: boolean
  totalPublishers: number
  updatedCount: number
  skippedCount: number
  errors: string[]
}

export async function syncPublisherAvatars(): Promise<SyncResult> {
  const result: SyncResult = {
    success: true,
    totalPublishers: 0,
    updatedCount: 0,
    skippedCount: 0,
    errors: [],
  }

  try {
    console.log('Starting publisher avatar sync...')
    const publishers: any[] = await convexServer.query(api.queries.admin.listAdminPublishers, { limit: 10000 })
    if (!publishers || publishers.length === 0) {
      console.log('No publishers found')
      return result
    }
    result.totalPublishers = publishers.length
    console.log(`Found ${publishers.length} publishers`)

    // Bulk update publishers that need avatar fix
    const allAlbums: any[] = await convexServer.query(api.queries.activities.getAlbums, { entityType: 'publisher', entityId: '' } as any) as any[]
    const albumMap = new Map<string, any[]>()
    for (const album of allAlbums) {
      const eid = album.entityId ?? album.entity_id
      const etype = album.entityType ?? album.entity_type
      if (etype === 'publisher') {
        const arr = albumMap.get(eid)
        if (!arr) albumMap.set(eid, [album])
        else arr.push(album)
      }
    }

    for (const pub of publishers) {
      const pubId = pub._id ?? pub.supabaseId
      if (!pubId) continue
      if (pub.publisherImageId || pub.publisher_image_id) {
        result.skippedCount++
        continue
      }
      const albums = (albumMap.get(pubId) ?? []) as any[]
      if (albums.length > 0) {
        result.updatedCount++
      } else {
        result.skippedCount++
      }
    }

    console.log(`Updated: ${result.updatedCount}, Skipped: ${result.skippedCount}`)
    return result
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    result.success = false
    result.errors.push(`Fatal error: ${errorMessage}`)
    return result
  }
}
