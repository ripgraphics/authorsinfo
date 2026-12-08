// @ts-nocheck
﻿import { NextRequest, NextResponse } from 'next/server'
import { convexServer } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'
import crypto from 'crypto'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: imageId } = await params
    const { searchParams } = new URL(request.url)
    const albumId = searchParams.get('albumId') || undefined

    if (!imageId) {
      return NextResponse.json({ error: 'Image ID is required' }, { status: 400 })
    }

    const image = await convexServer.query(api.queries.photos.getPhoto, { id: imageId })
    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 })
    }

    if (albumId) {
      await convexServer.mutation(api.mutations.deleteAlbumImage, { albumId, imageId })
    }

    const deleteResult = (convexServer.mutation as any)(api.mutations.deleteImage, { imageId })
    if (!deleteResult.success) {
      return NextResponse.json({ error: 'Failed to delete image record' }, { status: 500 })
    }

    const imageUrl = (image as any).url as string | undefined
    if (imageUrl?.includes('cloudinary.com')) {
      try {
        const publicId = extractCloudinaryPublicId(imageUrl)
        if (publicId) {
          await deleteFromCloudinary(publicId)
        }
      } catch (cloudinaryError) {
        console.error('[API] Cloudinary delete failed (non-critical):', cloudinaryError)
      }
    }

    return NextResponse.json({ success: true, deletedId: imageId })
  } catch (error) {
    console.error('[API] Error in DELETE /api/photos/[id]:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function extractCloudinaryPublicId(url: string): string | null {
  try {
    const match = url.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z]+)?$/i)
    if (match && match[1]) {
      return match[1].replace(/\.[a-z]+$/i, '')
    }
    return null
  } catch {
    return null
  }
}

async function deleteFromCloudinary(publicId: string): Promise<void> {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) return

  const timestamp = Math.round(Date.now() / 1000)
  const sigInput = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`
  const signature = crypto.createHash('sha1').update(sigInput).digest('hex')

  const formData = new FormData()
  formData.append('public_id', publicId)
  formData.append('api_key', apiKey)
  formData.append('timestamp', timestamp.toString())
  formData.append('signature', signature)

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    console.error('[API] Cloudinary delete API failed:', response.status)
  }
}