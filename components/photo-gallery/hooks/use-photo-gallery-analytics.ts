// Supabase removed — analytics tracked via Convex mutations (photos.recordView etc)
'use client'
import { useCallback, useState } from 'react'

interface AnalyticsData { total_views: number; total_likes: number; engagement_rate: number }

export function usePhotoGalleryAnalytics(_albumId: string) {
  const [data] = useState<AnalyticsData>({ total_views: 0, total_likes: 0, engagement_rate: 0 })
  const trackEvent = useCallback(async (_e: any) => {}, [])
  const trackView = useCallback(() => {}, [])
  const trackUpload = useCallback((_id?: string) => {}, [])
  const trackImageClick = useCallback((_id?: string) => {}, [])
  return { analyticsData: data, isLoading: false, trackEvent, trackView, trackUpload, trackImageClick }
}
