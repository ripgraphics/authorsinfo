'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import crypto from 'crypto'

export async function uploadPhoto(
  file: File,
  entityType: string,
  entityId: string,
  albumId?: string
) {
  try {
    const authResult = await requireConvexUser()
    if (!authResult.ok) throw new Error('Authentication required')

    // Get Cloudinary credentials from environment variables
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error('Cloudinary credentials are not properly configured')
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      throw new Error(`Invalid file type: ${file.type}. Only images are allowed.`)
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      throw new Error(
        `File too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Maximum size is 10MB.`
      )
    }

    // Create a timestamp for the signature
    const timestamp = Math.round(new Date().getTime() / 1000)

    // Prepare transformation parameters
    const transformationString = 'f_webp,q_95' // Convert to WebP with 95% quality

    // Create the parameters object for signature
    const params: Record<string, string> = {
      timestamp: timestamp.toString(),
      folder: `authorsinfo/${entityType}_photos`,
      transformation: transformationString,
    }

    // Sort parameters alphabetically by key as required by Cloudinary
    const sortedParams = Object.keys(params)
      .sort()
      .reduce((acc: Record<string, string>, key) => {
        acc[key] = params[key]
        return acc
      }, {})

    // Create signature string from sorted parameters
    const signatureString =
      Object.entries(sortedParams)
        .map(([key, value]) => `${key}=${value}`)
        .join('&') + apiSecret

    // Generate the signature
    const signature = crypto.createHash('sha1').update(signatureString).digest('hex')

    // Convert file to base64
    const arrayBuffer = await file.arrayBuffer()
    const base64 = Buffer.from(arrayBuffer).toString('base64')
    const dataUrl = `data:${file.type};base64,${base64}`

    // Prepare the form data
    const formData = new FormData()
    formData.append('file', dataUrl)
    formData.append('api_key', apiKey)
    formData.append('timestamp', timestamp.toString())
    formData.append('signature', signature)
    formData.append('folder', `authorsinfo/${entityType}_photos`)
    formData.append('transformation', transformationString)

    // Upload to Cloudinary
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
    })

    // Check if the response is ok
    if (!response.ok) {
      const errorText = await response.text()
      console.error('Cloudinary upload failed:', errorText)
      throw new Error(`Cloudinary upload failed: ${errorText}`)
    }

    // Parse response
    const data = await response.json()

    // Record image in Convex
    const recordResult = await fetchMutation(api.mutations.uploads.recordImageUpload, {
      url: data.secure_url,
      altText: file.name,
      storageProvider: 'cloudinary',
      storagePath: `authorsinfo/${entityType}_photos`,
      originalFilename: file.name,
      fileSize: file.size,
      mimeType: file.type,
      metadata: {
        uploaded_at: new Date().toISOString(),
        original_filename: file.name,
        file_size: file.size,
        mime_type: file.type,
        upload_method: 'cloudinary',
      },
    }) as any

    if (!recordResult?.success) {
      throw new Error('Failed to create image record')
    }

    const imageId = recordResult.image?._id ?? recordResult.image

    // Create album image record if albumId is provided
    let albumImageId: string | undefined
    if (albumId && imageId) {
      const albumResult = await fetchMutation(api.mutations.uploads.addAlbumImage, {
        albumId,
        imageId,
        isCover: false,
        isFeatured: false,
        metadata: {
          uploaded_at: new Date().toISOString(),
          original_filename: file.name,
          file_size: file.size,
          mime_type: file.type,
          upload_method: 'cloudinary',
        },
      }) as any
      albumImageId = albumResult?.albumImage?._id ?? albumResult?.albumImage
    }

    return {
      url: data.secure_url,
      publicId: data.public_id,
      imageId,
      albumImageId,
    }
  } catch (error) {
    console.error('Error uploading photo:', error)
    throw error
  }
}
