import { NextRequest, NextResponse } from 'next/server'

/**
 * /api/friends  (POST = send request, DELETE = remove friend)
 *
 * Friend writes now go through the Convex client directly
 * (`api.mutations.friends.addFriend` / `removeFriend`) because Convex mutations
 * need the caller's auth token, which only exists in the browser. This route no
 * longer talks to Supabase (decommissioned). It returns a clear 200 payload so
 * callers that still hit it degrade gracefully instead of receiving a 401/500.
 */
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: 'Friend requests are sent through the Convex client.',
    },
    { status: 200 }
  )
}

export async function DELETE() {
  return NextResponse.json(
    {
      success: false,
      message: 'Friend removal is handled through the Convex client.',
    },
    { status: 200 }
  )
}