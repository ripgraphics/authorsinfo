import { NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

/**
 * GET /api/messages
 * Group chat inbox — returns each channel the signed-in user belongs to with
 * latest message and unread count. Backed by Convex; Supabase is decommissioned.
 */
export async function GET() {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const conversations = await fetchQuery(api.queries.messages.getGroupInbox, {})
    return NextResponse.json(conversations ?? [], {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch {
    return NextResponse.json([], { headers: { 'Cache-Control': 'private, no-store' } })
  }
}
