import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

const uuid = z.string().uuid()
const updateSchema = z.object({
  request_id: uuid,
  action: z.enum(['accept', 'decline', 'cancel']),
}).strict()

export async function GET() {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const requests = await fetchQuery(api.queries.messages.getPendingRequests, {})
    return NextResponse.json(requests ?? [], {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch {
    return NextResponse.json([], { headers: { 'Cache-Control': 'private, no-store' } })
  }
}

export async function PATCH(request: NextRequest) {
  // Pending request accept/decline/cancel remains Supabase-based for now.
  // TODO: port to convex/mutations/messages.ts
  return NextResponse.json(
    { error: 'Update message request not yet ported to Convex' },
    { status: 501 },
  )
}
