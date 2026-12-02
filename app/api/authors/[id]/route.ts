import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { convexServer } from '@/lib/convex-server'
import { upsertContactInfo } from '@/utils/contactInfo'

// Flatten a raw Convex author document into supabase-like shape
function flattenAuthor(author: any): any {
  if (!author) return null
  return {
    id: author.supabaseId ?? author._id,
    name: author.name ?? null,
    bio: author.bio ?? null,
    featured: author.featured ?? null,
    birth_date: author.birthDate ? new Date(author.birthDate).toISOString() : null,
    nationality: author.nationality ?? null,
    website: author.website ?? null,
    twitter_handle: author.twitterHandle ?? null,
    social_handle: author.socialHandle ?? null,
    instagram_handle: author.instagramHandle ?? null,
    goodreads_url: author.goodreadsUrl ?? null,
    author_image_id: author.authorImageId ?? null,
    cover_image_id: author.coverImageId ?? null,
    created_at: new Date(author.createdAt ?? Date.now()).toISOString(),
    updated_at: new Date(author.updatedAt ?? Date.now()).toISOString(),
  }
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await context.params
    const id = resolvedParams.id
    if (!id) {
      return NextResponse.json({ error: 'Author ID is required' }, { status: 400 })
    }

    const raw = await convexServer.query(api.queries.authors.getAuthor, { id })
    if (!raw) {
      return NextResponse.json({ error: 'Author not found' }, { status: 404 })
    }

    const authorData = flattenAuthor(raw)
    return NextResponse.json(authorData)
  } catch (err) {
    console.error('Internal server error in author route:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await context.params
    const id = resolvedParams.id
    if (!id) {
      return NextResponse.json({ error: 'Author ID is required' }, { status: 400 })
    }

    const body = (await request.json()) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const auth = await requireConvexUser()
    if (!auth.ok) return auth.response

    // Section-based updates (overview / contact)
    if (body.section && body.data) {
      const section = body.section as string
      const data = body.data as Record<string, unknown>

      if (section === 'overview') {
        const sanitized: Record<string, any> = {}
        if (data.bio !== undefined) sanitized.bio = data.bio ?? null
        if (data.birth_date !== undefined) sanitized.birthDate = data.birth_date ? new Date(data.birth_date as any).getTime() : null
        if (data.nationality !== undefined) sanitized.nationality = data.nationality ?? null
        if (data.website !== undefined) sanitized.website = data.website ?? null
        if (data.twitter_handle !== undefined) sanitized.twitterHandle = data.twitter_handle ?? null
        if (data.social_handle !== undefined) sanitized.socialHandle = data.social_handle ?? null
        if (data.instagram_handle !== undefined) sanitized.instagramHandle = data.instagram_handle ?? null
        if (data.goodreads_url !== undefined) sanitized.goodreadsUrl = data.goodreads_url ?? null

        if (Object.keys(sanitized).length === 0) {
          return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
        }

        await fetchMutation(api.mutations.authors.patchAuthor, { id, fields: sanitized })
        const updated = await convexServer.query(api.queries.authors.getAuthor, { id })
        return NextResponse.json(flattenAuthor(updated))
      }

      if (section === 'contact' || section === 'location') {
        const contactData: Record<string, any> = {
          entity_type: 'author',
          entity_id: id,
        }
        if (section === 'contact') {
          if (data.email !== undefined) contactData.email = data.email ?? undefined
          if (data.phone !== undefined) contactData.phone = data.phone ?? undefined
          if (data.website !== undefined) contactData.website = data.website ?? undefined
        }
        if (section === 'location') {
          if (data.address_line1 !== undefined) contactData.address_line1 = data.address_line1 ?? undefined
          if (data.address_line2 !== undefined) contactData.address_line2 = data.address_line2 ?? undefined
          if (data.city !== undefined) contactData.city = data.city ?? undefined
          if (data.state !== undefined) contactData.state = data.state ?? undefined
          if (data.postal_code !== undefined) contactData.postal_code = data.postal_code ?? undefined
          if (data.country !== undefined) contactData.country = data.country ?? undefined
        }

        // Contact info lives on the supabase side; persist there via the helper.
        await upsertContactInfo(contactData as any)

        const updated = await convexServer.query(api.queries.authors.getAuthor, { id })
        return NextResponse.json(flattenAuthor(updated) ?? contactData)
      }

      return NextResponse.json({ error: 'Invalid section specified' }, { status: 400 })
    }

    // Legacy fallback: merge provided scalar fields directly.
    const allowedFields = [
      'name', 'bio', 'nationality', 'birth_date', 'website',
      'twitter_handle', 'social_handle', 'instagram_handle', 'goodreads_url',
    ]
    const flat: Record<string, any> = {}
    for (const field of allowedFields) {
      if ((body as any)[field] !== undefined) {
        const val = (body as any)[field]
        flat[field === 'birth_date' ? 'birthDate' : field] = val
      }
    }
    if (Object.keys(flat).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    await fetchMutation(api.mutations.authors.patchAuthor, { id, fields: flat })
    const updated = await convexServer.query(api.queries.authors.getAuthor, { id })
    return NextResponse.json(flattenAuthor(updated))
  } catch (err) {
    console.error('Internal server error in author update route:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}