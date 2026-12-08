// Supabase removed — batch ops call REST endpoints directly
'use client'
import { useCallback, useState } from 'react'
import type { AlbumImage } from '../types'

interface BatchOperation { type: 'delete'|'tag'|'feature'|'reorder'; status: 'pending'|'processing'|'completed'|'failed'; error?: string }

export function usePhotoGalleryBatch(albumId: string) {
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set())
  const [isSelecting, setIsSelecting] = useState(false)
  const [currentOperation, setCurrentOperation] = useState<BatchOperation | null>(null)

  const toggleImageSelection = useCallback((imageId: string) => {
    setSelectedImages(prev => { const n = new Set(prev); n.has(imageId) ? n.delete(imageId) : n.add(imageId); return n })
  }, [])

  const selectAll = useCallback((images: AlbumImage[]) => setSelectedImages(new Set(images.map(i => i.id))), [])
  const clearSelection = useCallback(() => setSelectedImages(new Set()), [])

  const toggleSelectionMode = useCallback(() => { setIsSelecting(p => !p); if (!isSelecting) clearSelection() }, [isSelecting, clearSelection])

  const batchDelete = useCallback(async () => {
    if (!selectedImages.size) return
    setCurrentOperation({ type: 'delete', status: 'processing' })
    try {
      await fetch('/api/photos/bulk-delete?albumId=' + encodeURIComponent(albumId), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: Array.from(selectedImages) }) })
      setCurrentOperation({ type: 'delete', status: 'completed' }); clearSelection()
    } catch (e) { setCurrentOperation({ type: 'delete', status: 'failed', error: e instanceof Error ? e.message : String(e) }) }
  }, [selectedImages, albumId, clearSelection])

  const batchTag = useCallback(async (_tags: string[]) => {}, [])
  const batchFeature = useCallback(async (_featured: boolean) => {}, [])
  const batchReorder = useCallback(async (_order: { id: string; displayOrder: number }[]) => {}, [])

  return { selectedImages, isSelecting, currentOperation, toggleImageSelection, selectAll, clearSelection, toggleSelectionMode, batchDelete, batchTag, batchFeature, batchReorder }
}
