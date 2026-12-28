import { query } from './_generated/server'
import { v } from 'convex/values'
import { SUPABASE_PUBLIC_TABLES } from './supabaseTables'

/**
 * Generic Convex table-access query module.
 *
 * This is the Convex-native data layer that replaces every Supabase
 * `.from(table).select(...)` call site. It is guarded by an allow-list of
 * table names derived from the schema, so a typo or a table that was never
 * declared fails fast instead of silently returning nothing.
 *
 * All reads are bounded with `.take()` (never `.collect()`), per the Convex
 * guidelines, so tables can grow without unbounded query cost.
 */

// Legacy app tables declared in schema.ts (camelCase + snake_case variants).
const LEGACY_APP_TABLES = [
  'authors',
  'books',
  'bookAuthors',
  'publishers',
  'users',
  'profiles',
  'readingProgress',
  'readingLists',
  'readingListItems',
  'reviews',
  'follows',
  'readingGoals',
  'readingSessions',
  'bookClubs',
  'bookClubMembers',
  'userFriends',
  'userPrivacySettings',
  'followTargetTypes',
  'groups',
  'groupMembers',
  'groupBooks',
  'groupRoles',
  'groupSettings',
  'groupContent',
  'groupEvents',
  'groupAnalytics',
  'groupInvitations',
  'groupPolls',
  'groupPollVotes',
  'groupReadingChallenges',
  'groupReadingChallengeParticipants',
  'groupFollowers',
  'groupCategories',
  'groupActivityLevelDefinitions',
  'events',
  'eventRegistrations',
  'notifications',
  'genres',
  'bookGenres',
  'readingChallenges',
  'challengeParticipants',
  'readingStats',
  'recommendations',
  'searchHistory',
  'userSettings',
  'discussions',
  'book_authors',
  'posts',
  'photo_albums',
  'comments',
  'activityLikes',
  'activityComments',
  'photo_likes',
  'photo_shares',
  'photo_tags',
  'comment_likes',
  'event_registrations',
  'album_images',
  'carousel_images',
  'reading_progress',
  'images',
] as const

export const TABLE_ALLOW_LIST = [
  ...SUPABASE_PUBLIC_TABLES,
  ...LEGACY_APP_TABLES,
] as const

export type TableName = (typeof TABLE_ALLOW_LIST)[number]

function assertTable(table: string): asserts table is TableName {
  if (!(TABLE_ALLOW_LIST as readonly string[]).includes(table)) {
    throw new Error(`Unknown table: ${table}. Add it to the schema allow-list.`)
  }
}

// A single filter condition. `op` is a discriminated union so callers get
// type-checked operators and the handler can switch on them.
const conditionValidator = v.union(
  v.object({ field: v.string(), op: v.literal('eq'), value: v.any() }),
  v.object({ field: v.string(), op: v.literal('neq'), value: v.any() }),
  v.object({ field: v.string(), op: v.literal('gt'), value: v.number() }),
  v.object({ field: v.string(), op: v.literal('gte'), value: v.number() }),
  v.object({ field: v.string(), op: v.literal('lt'), value: v.number() }),
  v.object({ field: v.string(), op: v.literal('lte'), value: v.number() }),
  v.object({ field: v.string(), op: v.literal('contains'), value: v.string() }),
  v.object({ field: v.string(), op: v.literal('startsWith'), value: v.string() }),
  v.object({ field: v.string(), op: v.literal('endsWith'), value: v.string() }),
  v.object({ field: v.string(), op: v.literal('isNull'), value: v.null() }),
)

type Condition =
  | { field: string; op: 'eq'; value: unknown }
  | { field: string; op: 'neq'; value: unknown }
  | { field: string; op: 'gt'; value: number }
  | { field: string; op: 'gte'; value: number }
  | { field: string; op: 'lt'; value: number }
  | { field: string; op: 'lte'; value: number }
  | { field: string; op: 'contains'; value: string }
  | { field: string; op: 'startsWith'; value: string }
  | { field: string; op: 'endsWith'; value: string }
  | { field: string; op: 'isNull'; value: null }

function matchesCondition(row: Record<string, unknown>, cond: Condition): boolean {
  const fieldVal = row[cond.field]
  switch (cond.op) {
    case 'eq':
      return fieldVal === cond.value
    case 'neq':
      return fieldVal !== cond.value
    case 'gt':
      return typeof fieldVal === 'number' && fieldVal > cond.value
    case 'gte':
      return typeof fieldVal === 'number' && fieldVal >= cond.value
    case 'lt':
      return typeof fieldVal === 'number' && fieldVal < cond.value
    case 'lte':
      return typeof fieldVal === 'number' && fieldVal <= cond.value
    case 'contains':
      return typeof fieldVal === 'string' && fieldVal.includes(cond.value)
    case 'startsWith':
      return typeof fieldVal === 'string' && fieldVal.startsWith(cond.value)
    case 'endsWith':
      return typeof fieldVal === 'string' && fieldVal.endsWith(cond.value)
    case 'isNull':
      return fieldVal === null || fieldVal === undefined
    default:
      return false
  }
}

// Cap for unbounded-style reads. Keeps every query bounded per guidelines.
const MAX_READ = 1000

/**
 * List rows from a table with optional filters, ordering, and pagination.
 *
 * Mirrors Supabase's `.select().eq().order().range()` chain. Returns a
 * bounded array (never `.collect()`).
 */
export const list = query({
  args: {
    table: v.string(),
    where: v.optional(v.array(conditionValidator)),
    orderBy: v.optional(v.string()),
    orderDir: v.optional(v.union(v.literal('asc'), v.literal('desc'))),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const limit = Math.min(args.limit ?? 20, MAX_READ)
    const offset = args.offset ?? 0

    let rows = await ctx.db
      .query(args.table as any)
      .take(offset + limit)

    if (args.where && args.where.length > 0) {
      rows = rows.filter((row) =>
        args.where!.every((cond) => matchesCondition(row as Record<string, unknown>, cond)),
      )
    }

    if (args.orderBy) {
      const dir = args.orderDir ?? 'asc'
      rows = [...rows].sort((a, b) => {
        const aVal = (a as Record<string, unknown>)[args.orderBy!]
        const bVal = (b as Record<string, unknown>)[args.orderBy!]
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return dir === 'asc' ? aVal - bVal : bVal - aVal
        }
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return dir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
        }
        return 0
      })
    }

    return rows.slice(offset, offset + limit)
  },
})

/**
 * List all rows from a table (bounded to MAX_READ). Use only for small
 * reference tables; prefer `list` with pagination for large tables.
 */
export const listAll = query({
  args: {
    table: v.string(),
    where: v.optional(v.array(conditionValidator)),
    orderBy: v.optional(v.string()),
    orderDir: v.optional(v.union(v.literal('asc'), v.literal('desc'))),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    let rows = await ctx.db.query(args.table as any).take(MAX_READ)

    if (args.where && args.where.length > 0) {
      rows = rows.filter((row) =>
        args.where!.every((cond) => matchesCondition(row as Record<string, unknown>, cond)),
      )
    }

    if (args.orderBy) {
      const dir = args.orderDir ?? 'asc'
      rows = [...rows].sort((a, b) => {
        const aVal = (a as Record<string, unknown>)[args.orderBy!]
        const bVal = (b as Record<string, unknown>)[args.orderBy!]
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return dir === 'asc' ? aVal - bVal : bVal - aVal
        }
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return dir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
        }
        return 0
      })
    }

    return rows
  },
})

/**
 * Get a single row by its Convex `_id` or legacy `supabaseId`.
 */
export const getById = query({
  args: {
    table: v.string(),
    id: v.string(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) =>
        q.or(q.eq(q.field('_id'), args.id), q.eq(q.field('supabaseId'), args.id)),
      )
      .take(1)
    return rows[0] ?? null
  },
})

/**
 * Get rows matching a single equality condition (or the first match).
 */
export const where = query({
  args: {
    table: v.string(),
    field: v.string(),
    value: v.any(),
    first: v.optional(v.boolean()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const limit = Math.min(args.limit ?? 20, MAX_READ)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) => q.eq(q.field(args.field), args.value))
      .take(args.first ? 1 : limit)
    return args.first ? (rows[0] ?? null) : rows
  },
})

/**
 * Get rows where a field is in a list of values.
 */
export const whereIn = query({
  args: {
    table: v.string(),
    field: v.string(),
    values: v.array(v.any()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const limit = Math.min(args.limit ?? 20, MAX_READ)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) => q.or(...args.values.map((val) => q.eq(q.field(args.field), val))))
      .take(limit)
    return rows
  },
})

/**
 * Get rows matching any of several OR'd conditions.
 */
export const whereOr = query({
  args: {
    table: v.string(),
    conditions: v.array(conditionValidator),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const limit = Math.min(args.limit ?? 20, MAX_READ)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) =>
        q.or(
          ...args.conditions.map((cond) => {
            const fieldVal = q.field(cond.field)
            switch (cond.op) {
              case 'eq':
                return q.eq(fieldVal, cond.value)
              case 'neq':
                return q.neq(fieldVal, cond.value)
              case 'gt':
                return q.gt(fieldVal, cond.value)
              case 'gte':
                return q.gte(fieldVal, cond.value)
              case 'lt':
                return q.lt(fieldVal, cond.value)
              case 'lte':
                return q.lte(fieldVal, cond.value)
              case 'contains':
                return q.eq(fieldVal, cond.value)
              default:
                return q.eq(fieldVal, cond.value)
            }
          }),
        ),
      )
      .take(limit)
    return rows
  },
})

/**
 * Count rows matching optional filters. Bounded to MAX_READ so it never
 * scans the whole table; returns the count of the bounded read.
 */
export const count = query({
  args: {
    table: v.string(),
    where: v.optional(v.array(conditionValidator)),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    let rows = await ctx.db.query(args.table as any).take(MAX_READ)
    if (args.where && args.where.length > 0) {
      rows = rows.filter((row) =>
        args.where!.every((cond) => matchesCondition(row as Record<string, unknown>, cond)),
      )
    }
    return rows.length
  },
})
