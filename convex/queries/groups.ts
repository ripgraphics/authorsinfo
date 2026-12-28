import { query } from '../_generated/server'
import { v } from 'convex/values'
import { enrichBooksWithCovers } from '../shared/bookCovers'

/**
 * Get a group by ID (Supabase UUID or Convex _id)
 */
export const getGroup = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const results = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.id), q.eq(q.field('_id'), args.id)))
      .take(1)
    return results[0] ?? null
  },
})

/**
 * Get user privacy settings
 */
export const getUserPrivacySettings = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const results = await ctx.db
      .query('userPrivacySettings')
      .filter(q => q.eq(q.field('userId'), args.userId))
      .take(1)
    return results[0] ?? null
  },
})

/**
 * Get group members
 */
export const getGroupMembers = query({
  args: { groupId: v.string() },
  handler: async (ctx, args) => {
    // Resolve group to Convex _id
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const memberResults = await ctx.db
      .query('groupMembers')
      .filter(q => q.and(q.eq(q.field('groupId'), group.supabaseId ?? group._id), q.eq(q.field('status'), 'active')))
      .take(500)

    const userIds = memberResults.map(m => m.userId)
    if (userIds.length === 0) return []

    const userResults = await ctx.db
      .query('users')
      .filter(q => q.or(...userIds.map(id => q.eq(q.field('supabaseId'), id))))
      .take(500)

    const profileResults = await ctx.db
      .query('profiles')
      .filter(q => q.or(...userIds.map(id => q.eq(q.field('userId'), id))))
      .take(500)

    const userMap = new Map(userResults.map(u => [u.supabaseId, u]))
    const profileMap = new Map(profileResults.map(p => [p.userId, p]))

    return memberResults.map(m => {
      const user = userMap.get(m.userId)
      const profile = profileMap.get(m.userId)
      return {
        userId: m.userId,
        status: m.status,
        joinedAt: m.joinedAt,
        user: user ? {
          id: user.supabaseId ?? user._id,
          name: user.name,
          email: user.email,
          avatarUrl: profile?.avatarImage ?? null,
        } : null,
      }
    }).sort((a, b) => (b.joinedAt ?? 0) - (a.joinedAt ?? 0))
  },
})

/**
 * Get books associated with a group
 */
export const getGroupBooks = query({
  args: { groupId: v.string() },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const gbResults = await ctx.db
      .query('groupBooks')
      .filter(q => q.eq(q.field('groupId'), group.supabaseId ?? group._id))
      .take(500)

    const bookIds = gbResults.map(gb => gb.bookId)
    if (bookIds.length === 0) return []

    const bookResults = await ctx.db
      .query('books')
      .filter(q => q.or(...bookIds.map(id => q.eq(q.field('_id'), id))))
      .take(500)

    return enrichBooksWithCovers(ctx, bookResults)
  },
})

/**
 * List all roles for a group
 */
export const listGroupRoles = query({
  args: { groupId: v.string() },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const rows = await ctx.db
      .query('groupRoles')
      .filter(q => q.eq(q.field('groupId'), group.supabaseId ?? group._id))
      .collect()

    return rows
  },
})

/**
 * Get a specific group role by ID
 */
export const getGroupRole = query({
  args: { roleId: v.string() },
  handler: async (ctx, args) => {
    const results = await ctx.db.query('groupRoles').filter(q => q.eq(q.field('_id'), args.roleId)).take(1)
    return results[0] ?? null
  },
})

/**
 * List group invitations for a group
 */
export const getGroupInvitations = query({
  args: { groupId: v.string() },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const rows = await ctx.db
      .query('groupInvitations')
      .filter(q => q.eq(q.field('groupId'), group.supabaseId ?? group._id))
      .collect()

    // Filter out expired ones unless explicitly requested
    const now = new Date().toISOString()
    const activeRows = rows.filter((r: any) => (r.expiresAt ? r.expiresAt > now : true))

    return activeRows
  },
})

/**
 * List audit log entries for a group with filters
 */
export const listAuditLog = query({
  args: {
    groupId: v.string(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    action: v.optional(v.string()),
    entityType: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const supabaseGroupId = group.supabaseId ?? group._id

    let rows = await ctx.db
      .query('group_audit_log')
      .filter(q => q.eq(q.field('groupId'), supabaseGroupId))
      .collect()

    if (args.startDate) {
      rows = rows.filter((r: any) => (r.createdAt || r.created_at) >= args.startDate!)
    }
    if (args.endDate) {
      rows = rows.filter((r: any) => (r.createdAt || r.created_at) <= args.endDate!)
    }
    if (args.action && args.action !== 'all') {
      rows = rows.filter((r: any) => r.action === args.action)
    }
    if (args.entityType && args.entityType !== 'all') {
      rows = rows.filter((r: any) => r.entityType === args.entityType || (r as any).entity_type === args.entityType)
    }

    rows.sort((a: any, b: any) => {
      const aTime = (a.createdAt ?? a.created_at ?? 0) as unknown as number
      const bTime = (b.createdAt ?? b.created_at ?? 0) as unknown as number
      return bTime - aTime
    })

    if (args.limit) {
      rows = rows.slice(0, args.limit!.valueOf())
    }

    return rows
  },
})

/**
 * List content moderation logs for a group
 */
export const listContentModerationLogs = query({
  args: {
    groupId: v.string(),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const supabaseGroupId = group.supabaseId ?? group._id

    let rows = await ctx.db
      .query('group_content_moderation_logs')
      .filter(q => q.eq(q.field('groupId'), supabaseGroupId))
      .collect()

    if (args.status && args.status !== 'all') {
      rows = rows.filter((r: any) => r.status === args.status)
    }

    rows.sort((a: any, b: any) => {
      const aTime = (a.createdAt ?? a.created_at ?? 0) as unknown as number
      const bTime = (b.createdAt ?? b.created_at ?? 0) as unknown as number
      return bTime - aTime
    })

    return rows
  },
})

/**
 * List groups with optional filtering by tab, search, category, sorting, pagination.
 * Supports discover (public only), my-groups (user's groups), and featured tabs.
 */
export const listGroups = query({
  args: {
    tab: v.optional(v.string()),
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    sortBy: v.optional(v.string()),
    limit: v.optional(v.number()),
    userId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 50, 200))
    let rows = await ctx.db.query('groups').collect()

    // Filter by tab
    if (args.tab === 'discover' || !args.tab) {
      rows = rows.filter((g: any) => g.isPrivate === false || g.is_private === false)
    } else if (args.tab === 'my-groups' && args.userId) {
      rows = rows.filter((g: any) =>
        (g.ownerId ?? g.owner_id) === args.userId ||
        (g.createdBy ?? g.created_by) === args.userId
      )
    } else if (args.tab === 'featured') {
      rows = rows.filter((g: any) => g.isPrivate === false || g.is_private === false)
    }

    // Filter by category
    if (args.category && args.category !== 'all') {
      rows = rows.filter((g: any) => (g.category ?? '') === args.category)
    }

    // Search filter (case-insensitive)
    if (args.search && args.search.trim()) {
      const q = args.search.trim().toLowerCase()
      rows = rows.filter((g: any) => {
        const name = (g.name ?? '').toLowerCase()
        const desc = ((g.description ?? '') as string).toLowerCase()
        return name.includes(q) || desc.includes(q)
      })
    }

    // Sort
    const sortBy = args.sortBy ?? 'recent'
    rows.sort((a: any, b: any) => {
      if (sortBy === 'popular') {
        const aCount = (a.memberCount ?? a.member_count ?? 0) as number
        const bCount = (b.memberCount ?? b.member_count ?? 0) as number
        return bCount - aCount
      }
      if (sortBy === 'alphabetical') {
        return (a.name ?? '').localeCompare(b.name ?? '')
      }
      // recent is default
      const aTime = (a.createdAt ?? a.created_at ?? 0) as unknown as number
      const bTime = (b.createdAt ?? b.created_at ?? 0) as unknown as number
      return bTime - aTime
    })

    return rows.slice(0, limit)
  },
})

/**
 * List group analytics records
 */
export const listGroupAnalytics = query({
  args: {
    groupId: v.string(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const groupResults = await ctx.db
      .query('groups')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.groupId), q.eq(q.field('_id'), args.groupId)))
      .take(1)
    const group = groupResults[0]
    if (!group) return []

    const supabaseGroupId = group.supabaseId ?? group._id

    let rows = await ctx.db
      .query('group_analytics')
      .filter(q => q.eq(q.field('groupId'), supabaseGroupId))
      .collect()

    if (args.startDate) {
      rows = rows.filter((r: any) => r.date >= args.startDate!)
    }
    if (args.endDate) {
      rows = rows.filter((r: any) => r.date <= args.endDate!)
    }

    rows.sort((a: any, b: any) => (a.date ?? '').localeCompare(b.date ?? ''))

    return rows
  },
})