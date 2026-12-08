// Supabase removed — data via Convex useQuery + REST API
'use client'
import { useCallback, useState } from 'react'
import type { AlbumImage } from '../types'

interface AlbumMeta { id: string; name: string; description?: string; cover_image_id?: string; metadata?: Record<string, any> }
export interface AlbumState { isLoading: boolean; error: string | null; album: AlbumMeta | null; images: AlbumImage[] }

export function usePhotoGalleryAlbum(_options?: { autoUpdateMetadata?: boolean }) {
  const [albumState, setAlbumState] = useState<AlbumState>({ isLoading: false, error: null, album: null, images: [] })
  const setLoading = (loading: boolean, error: string | null = null) => setAlbumState(p => ({ ...p, isLoading: loading, error }))
  const createAlbum = useCallback(async () => { throw new Error('Not implemented — use REST POST /api/albums') }, [])
  const getAlbum = useCallback(async (_id: string) => null, [])
  const updateAlbum = useCallback(async (_id: string) => { throw new Error('Not implemented') }, [])
  const deleteAlbum = useCallback(async (_id: string) => {}, [])
  const getAlbumImages = useCallback(async (_id: string) => [] as AlbumImage[], [])
  const addImageToAlbum = useCallback(async () => {}, [])
  const removeImageFromAlbum = useCallback(async () => {}, [])
  const reorderImages = useCallback(async () => {}, [])
  const updateAlbumMetadata = useCallback(async () => {}, [])
  return { albumState, createAlbum, getAlbum, updateAlbum, deleteAlbum, getAlbumImages, addImageToAlbum, removeImageFromAlbum, reorderImages, updateAlbumMetadata }
}
