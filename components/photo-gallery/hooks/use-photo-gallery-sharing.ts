// Supabase removed
'use client'
import { useCallback } from 'react'
export function usePhotoGallerySharing(_options?: any) {
  const generateShareLink = useCallback(async (_imageId: string) => null, [])
  const revokeShareLink = useCallback(async (_token: string) => {}, [])
  return { shareState: { isLoading: false, error: null, shareLink: null }, generateShareLink, revokeShareLink }
}
