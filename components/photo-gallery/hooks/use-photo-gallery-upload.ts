// Supabase removed — uploads via REST /api/upload
'use client'
import { useCallback, useState } from 'react'
import type { AlbumImageLegacy } from '../types'

interface UploadState { isUploading: boolean; progress: number; error: string | null }

export function usePhotoGalleryUpload(options: { maxFileSize?: number; allowedTypes?: string[] } = {}) {
  const { maxFileSize = 10 * 1024 * 1024, allowedTypes = ['image/jpeg','image/png','image/webp','image/gif'] } = options
  const [uploadState, setUploadState] = useState<UploadState>({ isUploading: false, progress: 0, error: null })

  const validateFile = useCallback((file: File): string | null => {
    if (!allowedTypes.includes(file.type)) return 'Type not supported'
    if (file.size > maxFileSize) return 'Exceeds MB limit'
    return null
  }, [allowedTypes, maxFileSize])

  const uploadFile = useCallback(async (file: File, _albumId?: string, _entityType?: string, _entityId?: string) => {
    const err = validateFile(file)
    if (err) throw new Error(err)
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch('/api/upload/post-photo', { method: 'POST', body: formData })
    if (!res.ok) throw new Error(await res.text())
    return res.json() as Promise<AlbumImageLegacy>
  }, [validateFile])

  const uploadFiles = useCallback(async (files: File[]): Promise<AlbumImageLegacy[]> => {
    const results: AlbumImageLegacy[] = []
    for (const f of files) results.push(await uploadFile(f))
    return results
  }, [uploadFile])

  const deleteFile = useCallback(async (_img: AlbumImageLegacy) => {}, [])

  return { uploadState, uploadFile, uploadFiles, deleteFile }
}
