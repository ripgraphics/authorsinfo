/** @jest-environment node */

import { NextResponse } from 'next/server'
import { fetchQuery } from 'convex/nextjs'
import { GET } from '@/app/api/messages/route'
import * as convexSsrModule from '@/lib/auth/convex-ssr'

jest.mock('@/lib/auth/convex-ssr')
jest.mock('convex/nextjs', () => ({
  fetchQuery: jest.fn(),
}))

const mockRequireConvexUser = jest.mocked(convexSsrModule.requireConvexUser)
const mockFetchQuery = jest.mocked(fetchQuery)

const userId = '33333333-3333-4333-8333-333333333333'
const groupId = '11111111-1111-4111-8111-111111111111'
const channelId = '22222222-2222-4222-8222-222222222222'

beforeEach(() => {
  jest.clearAllMocks()
  mockRequireConvexUser.mockResolvedValue({
    ok: true,
    context: { user: { id: userId } },
  })
})

test('requires authentication for the inbox summary', async () => {
  mockRequireConvexUser.mockResolvedValue({
    ok: false,
    response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
  })

  expect((await GET()).status).toBe(401)
  expect(mockFetchQuery).not.toHaveBeenCalled()
})

test('returns group channels with latest message and unread count', async () => {
  mockFetchQuery.mockResolvedValue([
    {
      id: channelId,
      group_id: groupId,
      name: 'General',
      description: null,
      history_policy: 'retained_moderated',
      latest_message: {
        id: '44444444-4444-4444-8444-444444444444',
        channel_id: channelId,
        user_id: userId,
        message: 'Latest message',
        created_at: '2026-09-11T10:00:00.000Z',
      },
      unread_count: 1,
      kind: 'messenger_group',
      title: 'General',
      avatar_url: null,
      latest_message_preview: 'Latest message',
      latest_message_at: '2026-09-11T10:00:00.000Z',
    },
  ])

  const response = await GET()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toHaveLength(1)
  expect(body[0].id).toBe(channelId)
  expect(body[0].latest_message?.message).toBe('Latest message')
  expect(body[0].unread_count).toBe(1)
  expect(mockFetchQuery).toHaveBeenCalledTimes(1)
})

test('returns empty array when Convex query throws', async () => {
  mockFetchQuery.mockRejectedValue(new Error('db error'))

  const response = await GET()

  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toEqual([])
})
