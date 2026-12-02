/**
 * Messaging queries — group inbox, direct conversations, and pending requests.
 *
 * All underlying tables are v.any() catch-alls imported from Supabase, so we
 * cast rows through `unknown` before narrowing to avoid TS2352 on field access.
 */
import type { QueryCtx } from '../_generated/server'
import { query } from '../_generated/server'
import { resolveAvatarUrls } from '../shared/images'
import { loadUserMap, resolveUserKey } from '../shared/friends'

type AnyCtx = QueryCtx

async function getBlockedUserIds(ctx: AnyCtx, userId: string): Promise<Set<string>> {
  const allBlocks = await ctx.db.query('blocks').take(500)
  const ids = new Set<string>()
  for (const row of allBlocks) {
    const r = row as unknown as Record<string, unknown>
    if ((r.user_id as string) === userId) ids.add(r.blocked_user_id as string)
    if ((r.blocked_user_id as string) === userId) ids.add(r.user_id as string)
  }
  return ids
}

/** All group-inbox channels the caller belongs to, with unread counts. */
export const getGroupInbox = query({
  args: {},
  handler: async (ctx: AnyCtx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const maybeKey = await resolveUserKey(ctx, identity.tokenIdentifier)
    if (!maybeKey) return []
    const userId = maybeKey

    const allMemberships = await ctx.db.query('group_members').take(500)
    const memberships = (allMemberships as unknown as Array<Record<string, unknown>>)
      .filter((m: any) => m.user_id === userId && m.status === 'active')

    const groupIds = [...new Set(memberships.map((m: any) => m.group_id))]
    if (groupIds.length === 0) return []

    const allChannels = await ctx.db.query('group_chat_channels').take(500)
    const channels = (allChannels as unknown as Array<Record<string, unknown>>)
      .filter((c: any) =>
        groupIds.includes(c.group_id)
        && ((c.event_id ?? null) === null || c.is_event_channel === false),
      )

    if (channels.length === 0) return []

    const allGroups = await ctx.db.query('groups').take(500)
    const groupById = new Map(
      (allGroups as unknown as Array<Record<string, unknown>>)
        .filter((g: any) => groupIds.includes(g._id))
        .map((g: any) => [g._id, g]),
    )

    const coverImageIds = [...new Set(channels
      .map((c: any) => (groupById.get(c.group_id) as any)?.cover_image_id)
      .filter(Boolean) as string[]
    )]
    const imageById = coverImageIds.length > 0
      ? new Map(await resolveAvatarUrls(ctx, coverImageIds))
      : new Map<string, string>()

    const latestByChannel = new Map<string, Record<string, unknown>>()
    const unreadCountByChannel = new Map<string, number>()

    for (const channel of channels) {
      const channelId = channel._id as string
      const msgs = await ctx.db
        .query('group_chat_messages')
        .filter(q => q.eq(q.field('channel_id'), channelId))
        .order('desc')
        .take(1)
      latestByChannel.set(channelId, (msgs[0] as unknown as Record<string, unknown>) ?? {})

      const rsList = await ctx.db
        .query('group_chat_channel_read_state')
        .filter(q => q.and(
          q.eq(q.field('channel_id'), channelId),
          q.eq(q.field('user_id'), userId),
        ))
        .take(1)
      const rs = (rsList[0] as unknown as Record<string, unknown>) ?? {}
      const lastReadAt = rs.last_read_at as string | null

      const recent = await ctx.db
        .query('group_chat_messages')
        .filter(q => q.eq(q.field('channel_id'), channelId))
        .order('asc')
        .take(100)
      let count = 0
      for (const m of recent) {
        const createdAt = (m as unknown as Record<string, unknown>).created_at as string | null
        if (!createdAt) continue
        if (!lastReadAt || createdAt > lastReadAt) count++
      }
      unreadCountByChannel.set(channelId, count)
    }

    const results = channels.map(channel => {
      const doc = channel as Record<string, unknown>
      const groupId = (doc.group_id ?? '') as string
      const group = groupById.get(groupId) as Record<string, unknown> | undefined
      const channelIdStr = doc._id as string
      const msg = latestByChannel.get(channelIdStr)

      return {
        id: doc._id as string,
        group_id: groupId,
        name: (doc.name ?? null) as string | null,
        description: (doc.description ?? null) as string | null,
        history_policy: (doc.history_policy ?? 'retained_moderated') as string,
        latest_message: msg && Object.keys(msg).length > 0
          ? {
              id: msg._id as string,
              channel_id: msg.channel_id as string,
              user_id: (msg.user_id ?? null) as string | null,
              message: (msg.message ?? null) as string | null,
              created_at: (msg.created_at ?? null) as string | null,
            }
          : null,
        unread_count: unreadCountByChannel.get(channelIdStr) ?? 0,
        kind: 'messenger_group' as const,
        title: (doc.name ?? null) as string | null,
        avatar_url: group && (group.cover_image_id as string)
          ? (imageById.get(group.cover_image_id as string) ?? null)
          : null,
        latest_message_preview: msg ? (msg.message as string ?? null) : null,
        latest_message_at: msg ? (msg.created_at as string ?? null) : null,
      }
    })

    results.sort((a, b) => (b.latest_message_at ?? '').localeCompare(a.latest_message_at ?? ''))
    return results
  },
})

/** All direct conversations the caller participates in. */
export const getDirectConversations = query({
  args: {},
  handler: async (ctx: AnyCtx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const maybeKey = await resolveUserKey(ctx, identity.tokenIdentifier)
    if (!maybeKey) return []
    const userId = maybeKey
    const blockedIds = await getBlockedUserIds(ctx, userId)

    const allConvos = await ctx.db.query('direct_conversations').take(500)
    const convos = allConvos as unknown as Array<Record<string, unknown>>

    const userMap = await loadUserMap(ctx)
    const results: Array<{
      id: string
      user_low_id: string
      user_high_id: string
      created_at: string | null
      last_message_at: string | null
      participant_id: string
      participant: { id: string; name: string | null; email: string | null; avatar_url: string | null } | null
      last_message_preview: string | null
    }> = []

    for (const conv of convos) {
      const convDoc = conv as Record<string, unknown>
      const lowId = (convDoc.user_low_id ?? '') as string
      const highId = (convDoc.user_high_id ?? '') as string
      const participantId = lowId === userId ? highId : lowId
      if (participantId !== lowId && participantId !== highId) continue
      if (blockedIds.has(participantId as string)) continue
      const targetKey = await resolveUserKey(ctx, participantId as string)
      if (!targetKey) continue
      const participant = userMap.get(targetKey)
      if (!participant) continue

      const msgs = await ctx.db
        .query('direct_conversation_messages')
        .filter(q => q.eq(q.field('conversation_id'), conv._id))
        .order('desc')
        .take(3)
      const preview = ((msgs[0] as unknown as Record<string, unknown>)?.body as string ?? null) ?? null

      results.push({
        id: conv._id as string,
        user_low_id: conv.user_low_id as string,
        user_high_id: conv.user_high_id as string,
        created_at: (conv.created_at as string) ?? null,
        last_message_at: (conv.last_message_at as string) ?? null,
        participant_id: participantId as string,
        participant: {
          id: participant.supabaseId ?? participant._id,
          name: participant.name ?? null,
          email: participant.email ?? null,
          avatar_url: participant.avatar_url ?? null,
        },
        last_message_preview: preview,
      })
    }

    return results
  },
})

/** Pending direct-message requests received by the caller. */
export const getPendingRequests = query({
  args: {},
  handler: async (ctx: AnyCtx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const maybeKey = await resolveUserKey(ctx, identity.tokenIdentifier)
    if (!maybeKey) return []
    const userId = maybeKey

    const allRows = await ctx.db.query('direct_message_requests').take(500)
    const rows = (allRows as unknown as Array<Record<string, unknown>>)
      .filter((r: any) => r.recipient_id === userId && r.status === 'pending')

    if (rows.length === 0) return []

    const userMap = await loadUserMap(ctx)
    return rows.map(row => {
      const requester = userMap.get(row.requester_id as string)
      return {
        id: row._id as string,
        conversationId: row.conversation_id as string,
        requesterId: row.requester_id as string,
        recipientId: row.recipient_id as string,
        status: row.status as string,
        created_at: row.created_at as string,
        responded_at: (row.responded_at as string) ?? null,
        requesterName: requester?.name ?? null,
        requesterEmail: requester?.email ?? null,
        requesterPermalink: requester?.permalink ?? null,
      }
    })
  },
})
