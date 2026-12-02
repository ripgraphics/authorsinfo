/** @jest-environment node */

import { NextRequest, NextResponse } from 'next/server'
import { GET, PATCH } from '@/app/api/messages/requests/route'
import * as convexSsrModule from '@/lib/auth/convex-ssr'
import { fetchQuery } from 'convex/nextjs'

jest.mock('@/lib/auth/convex-ssr')
jest.mock('convex/nextjs', () => ({
  fetchQuery: jest.fn(),
}))

const mockRequireConvexUser = jest.mocked(convexSsrModule.requireConvexUser)
const mockFetchQuery = jest.mocked(fetchQuery)

const requesterId = '11111111-1111-4111-8111-111111111111'
const recipientId = '22222222-2222-4222-8222-222222222222'
const requestId = '33333333-3333-4333-8333-333333333333'

beforeEach(() => {
  jest.clearAllMocks()
  mockRequireConvexUser.mockResolvedValue({
    ok: true,
    context: { user: { id: recipientId } },
  })
})

test('requires authentication for pending requests', async () => {
  mockRequireConvexUser.mockResolvedValue({
    ok: false,
    response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
  })

  expect((await GET()).status).toBe(401)
  expect(mockFetchQuery).not.toHaveBeenCalled()
})

test('returns pending message requests from Convex', async () => {
  mockFetchQuery.mockResolvedValue([
    {
      id: requestId,
      conversationId: '44444444-4444-4444-8444-444444444444',
      requesterId,
      recipientId,
      status: 'pending',
      created_at: '2026-09-19T12:00:00.000Z',
      responded_at: null,
      requesterName: 'Test User',
      requesterEmail: 'test@example.com',
      requesterPermalink: 'test-user',
    },
  ])

  const response = await GET()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toHaveLength(1)
  expect(body[0].requesterId).toBe(requesterId)
  expect(body[0].status).toBe('pending')
  expect(mockFetchQuery).toHaveBeenCalledTimes(1)
})

test('returns empty array when no pending requests exist', async () => {
  mockFetchQuery.mockResolvedValue([])

  const response = await GET()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toEqual([])
})

test('PATCH returns 501 (not yet ported to Convex)', async () => {
  const req = new NextRequest('http://localhost/api/messages/requests', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: requestId, action: 'accept' }),
  })

  const response = await PATCH(req)

  expect(response.status).toBe(501)
  const body = await response.json()
  expect(body.error).toContain('not yet ported')
})
