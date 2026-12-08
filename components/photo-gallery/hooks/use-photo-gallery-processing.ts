// Supabase removed
'use client'
import { useCallback } from 'react'
export function usePhotoGalleryProcessing() {
  const processImage = useCallback(async (_url: string) => {}, [])
  const generateVariants = useCallback(async (_id: string) => {}, [])
  return { jobs: new Map(), processImage, generateVariants }
}
