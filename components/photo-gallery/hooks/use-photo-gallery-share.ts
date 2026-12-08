// Supabase removed
'use client'
import { useCallback } from 'react'
export function usePhotoGalleryShare() {
  const trackShare = useCallback(async (_imageId: string, _platform: string) => {}, [])
  return { trackShare }
}
