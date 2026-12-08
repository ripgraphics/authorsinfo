// Supabase removed
'use client'
import { useCallback } from 'react'
export function usePhotoGalleryAI() {
  const analyzeImage = useCallback(async (_url: string) => {}, [])
  const generateTags = useCallback(async (_url: string) => [] as string[], [])
  return { isProcessing: false, analyzeImage, generateTags }
}
