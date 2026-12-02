import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { requireConvexUser } from '@/lib/auth/convex-ssr'

const conversationSchema = z
  .object({
    user_id: z.string().uuid().optional(),
    user_permalink: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.user_id || value.user_permalink), {
    message: 'Target user is required',
  })

type ConversationRow = {
  id: string
  user_low_id: string
  user_high_id: string
  created_at?: string | null
  last_message_at?: string | null
}

type LatestMessageRow = {
  conversation_id: string
  body: string
  created_at: string
}

interface Participant {
  id: string
  name?: string | null
  email?: string | null
  avatar_url: string | null
}

export async function GET() {
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  try {
    const conversations = await fetchQuery(api.queries.messages.getDirectConversations, {})
    const result = (conversations as (ConversationRow & {
      participant_id: string
      participant: Participant | null
      last_message_preview: string | null
    })[]).map(c => ({
      ...c,
      participant: c.participant ?? null,
      last_message_preview: c.last_message_preview ?? null,
    }))
    return NextResponse.json(result ?? [], {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch (error) {
    console.error('Error fetching direct conversations:', error)
    return NextResponse.json([], { headers: { 'Cache-Control': 'private, no-store' } })
  }
}

export async function POST(request: NextRequest) {
  // Direct conversation creation remains Supabase-based for now; the GET path
  // that powers the floating-chat polling now hits Convex directly.
  // TODO: port create-conversation mutation to convex/mutations/messages.ts
  const auth = await requireConvexUser()
  if (!auth.ok) return auth.response

  return NextResponse.json(
    { error: 'Create conversation not yet ported to Convex' },
    { status: 501 },
  )
}
