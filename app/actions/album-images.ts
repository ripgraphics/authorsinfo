'use server'

import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

export async function linkImagesToAlbum(
  imageIds: string[],
  albumId: string,
  entityId: string,
  entityType: string
) {
  try {
    const linkedResults = await Promise.all(
      imageIds.map(async (imageId, index) => {
        const result = await fetchMutation(api.mutations.uploads.addAlbumImage, {
          albumId,
          imageId,
          displayOrder: index,
          isCover: index === 0,
          isFeatured: false,
          metadata: {
            upload_context: `${entityType}_album`,
            uploaded_at: new Date().toISOString(),
          },
        }) as any
        return result?.albumImage?._id ?? result?.albumImage
      })
    )

    return {
      success: true,
      linkedCount: linkedResults.length,
      albumImageIds: linkedResults.filter(Boolean),
    }
  } catch (error) {
    console.error('Error in linkImagesToAlbum:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }
  }
}
