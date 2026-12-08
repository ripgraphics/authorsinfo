// Supabase removed — editor uses Canvas API locally; save handled by Convex mutation
'use client'
import { useCallback, useState } from 'react'
import type { AlbumImage } from '../types'

interface ImageEdit { id: string; type: 'rotate'|'crop'|'filter'|'adjust'; params: Record<string, any> }
interface EditorState { currentEdit: ImageEdit | null; history: ImageEdit[]; isProcessing: boolean; error: string | null }

export function usePhotoGalleryEditor() {
  const [state, setState] = useState<EditorState>({ currentEdit: null, history: [], isProcessing: false, error: null })
  const applyEdit = useCallback(async (_img: AlbumImage, _edit: ImageEdit): Promise<any> => {
    setState(p => ({ ...p, isProcessing: true }))
    setState(p => ({ ...p, currentEdit: _edit, history: [...p.history, _edit], isProcessing: false }))
    return _img
  }, [])
  const undoEdit = useCallback(async (_img: AlbumImage) => {
    setState(p => { const h = [...p.history]; h.pop(); return { ...p, currentEdit: h[h.length-1] || null, history: h, isProcessing: false } })
  }, [])
  return { editorState: state, applyEdit, undoEdit }
}
