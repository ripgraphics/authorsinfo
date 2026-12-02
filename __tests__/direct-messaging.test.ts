/** @jest-environment node */

import { NextRequest, NextResponse } from 'next/server'
import { GET as listConversations, POST as createConversation } from '@/app/api/messages/direct/route'
import * as convexSsrModule from '@/lib/auth/convex-ssr'
import { fetchQuery } from 'convex/nextjs'

jest.mock('@/lib/auth/convex-ssr')
jest.mock('convex/nextjs', () => ({
  fetchQuery: jest.fn(),
}))

const mockRequireConvexUser = jest.mocked(convexSsrModule.requireConvexUser)
const mockFetchQuery = jest.mocked(fetchQuery)

const userId = '11111111-1111-4111-8111-111111111111'
const otherUserId = '22222222-2222-4222-8222-222222222222'
const conversationId = '33333333-3333-4333-8333-333333333333'

beforeEach(() => {
  jest.clearAllMocks()
  mockRequireConvexUser.mockResolvedValue({
    ok: true,
    context: { user: { id: userId } },
  })
})

test('requires authentication for the conversation list', async () => {
  mockRequireConvexUser.mockResolvedValue({
    ok: false,
    response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
  })

  expect((await listConversations()).status).toBe(401)
  expect(mockFetchQuery).not.toHaveBeenCalled()
})

test('returns direct conversations from Convex with participant details', async () => {
  mockFetchQuery.mockResolvedValue([
    {
      id: conversationId,
      user_low_id: userId,
      user_high_id: otherUserId,
      created_at: '2026-09-17T10:00:00.000Z',
      last_message_at: '2026-09-17T12:00:00.000Z',
      participant_id: otherUserId,
      participant: {
        id: otherUserId,
        name: 'Other User',
        email: 'other@example.com',
        avatar_url: 'https://example.com/avatar.jpg',
      },
      last_message_preview: 'Latest message',
    },
  ])

  const response = await listConversations()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toHaveLength(1)
  expect(body[0].id).toBe(conversationId)
  expect(body[0].participant_id).toBe(otherUserId)
  expect(body[0].last_message_preview).toBe('Latest message')
  expect(mockFetchQuery).toHaveBeenCalledTimes(1)
})

test('returns empty array when no direct conversations exist', async () => {
  mockFetchQuery.mockResolvedValue([])

  const response = await listConversations()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toEqual([])
})

test('returns empty array when Convex query throws', async () => {
  mockFetchQuery.mockRejectedValue(new Error('db error'))

  const response = await listConversations()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toEqual([])
})

test('POST returns 501 (create conversation not yet ported)', async () => {
  const req = new NextRequest('http://localhost/api/messages/direct', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: otherUserId }),
  })

  const response = await createConversation(req)

  expect(response.status).toBe(501)
  const body = await response.json()
  expect(body.error).toContain('not yet ported')
})
