import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { convexServer } from '@/lib/convex-server'

// Flatten a raw Convex publisher document into supabase-like shape
function flattenPublisher(pub: any): any {
  if (!pub) return null
  return {
    id: pub.supabaseId ?? pub._id,
    name: pub.name ?? null,
    website: pub.website ?? null,
    about: pub.about ?? null,
    founded_year: pub.foundedYear ?? null,
    country: pub.country ?? null,
    created_at: new Date(pub.createdAt ?? Date.now()).toISOString(),
    updated_at: new Date(pub.updatedAt ?? Date.now()).toISOString(),
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    if (!id) {
      return NextResponse.json({ error: 'Publisher ID is required' }, { status: 400 })
    }

    const raw = await convexServer.query(api.queries.publishers.getPublisher, { id })
    if (!raw) {
      return NextResponse.json({ error: 'Publisher not found' }, { status: 404 })
    }

    const data = flattenPublisher(raw)
    return NextResponse.json(data)
  } catch (error) {
    console.error('Error in GET /api/publishers/[id]:', error)
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await request.json()) as { section?: string; data?: Record<string, any> } | null
    if (!id) {
      return NextResponse.json({ error: 'Publisher ID is required' }, { status: 400 })
    }
    if (!body?.section || !body?.data) {
      return NextResponse.json({ error: 'Section and data are required' }, { status: 400 })
    }

    const sanitized: Record<string, any> = {}
    if (body.section === 'overview') {
      if (body.data.about !== undefined) sanitized.about = body.data.about
      if (body.data.founded_year !== undefined) sanitized.foundedYear = body.data.founded_year ? Number(body.data.founded_year) : null
      if (body.data.website !== undefined) sanitized.website = body.data.website
    } else if (body.section === 'contact') {
      if (body.data.email !== undefined) sanitized.email = body.data.email
      if (body.data.phone !== undefined) sanitized.phone = body.data.phone
    } else if (body.section === 'location') {
      if (body.data.address_line1 !== undefined) sanitized.address_line1 = body.data.address_line1
      if (body.data.address_line2 !== undefined) sanitized.address_line2 = body.data.address_line2
      if (body.data.city !== undefined) sanitized.city = body.data.city
      if (body.data.state !== undefined) sanitized.state = body.data.state
      if (body.data.postal_code !== undefined) sanitized.postal_code = body.data.postal_code
      if (body.data.country !== undefined) sanitized.country = body.data.country
    } else {
      return NextResponse.json({ error: 'Invalid section specified' }, { status: 400 })
    }

    await fetchMutation(api.mutations.publishers.patchPublisher, { id, fields: sanitized })
    const updated = await convexServer.query(api.queries.publishers.getPublisher, { id })
    return NextResponse.json(flattenPublisher(updated))
  } catch (error) {
    console.error('Error in PATCH /api/publishers/[id]:', error)
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 })
  }
}