// Supabase removed
'use client'
import { useCallback } from 'react'
export function usePhotoGalleryMonetization(_albumId: string) {
  const enablePremium = useCallback(async () => {}, [])
  const processSubscription = useCallback(async () => {}, [])
  const processTip = useCallback(async () => {}, [])
  const trackUpload = useCallback((_id?: string) => {}, [])
  return { isLoading: false, enablePremium, processSubscription, processTip }
}
