import { mutation } from './_generated/server'
import { v } from 'convex/values'
import { TABLE_ALLOW_LIST } from './tables'

/**
 * Generic Convex table-access mutation module.
 *
 * Replaces every Supabase `.insert()`, `.update()`, `.delete()`, and
 * `.upsert()` call site. All writes are atomic within a single mutation.
 * Table names are guarded by the same allow-list as `convex/tables.ts`.
 */

function assertTable(table: string): void {
  if (!(TABLE_ALLOW_LIST as readonly string[]).includes(table)) {
    throw new Error(`Unknown table: ${table}. Add it to the schema allow-list.`)
  }
}

/**
 * Insert a single document. Returns the new `_id`.
 */
export const insert = mutation({
  args: {
    table: v.string(),
    document: v.any(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    return await ctx.db.insert(args.table as any, args.document)
  },
})

/**
 * Insert many documents atomically. Returns the new `_id`s in order.
 */
export const insertMany = mutation({
  args: {
    table: v.string(),
    documents: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const ids: string[] = []
    for (const doc of args.documents) {
      ids.push(await ctx.db.insert(args.table as any, doc))
    }
    return ids
  },
})

/**
 * Shallow-merge fields onto an existing document by `_id`.
 */
export const update = mutation({
  args: {
    table: v.string(),
    id: v.string(),
    fields: v.any(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    await ctx.db.patch(args.table as any, args.id as any, args.fields)
    return args.id
  },
})

/**
 * Update every row matching a single equality condition.
 */
export const updateWhere = mutation({
  args: {
    table: v.string(),
    field: v.string(),
    value: v.any(),
    fields: v.any(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) => q.eq(q.field(args.field), args.value))
      .take(1000)
    for (const row of rows) {
      await ctx.db.patch(args.table as any, row._id, args.fields)
    }
    return rows.length
  },
})

/**
 * Delete a document by `_id`.
 */
export const deleteById = mutation({
  args: {
    table: v.string(),
    id: v.string(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    await ctx.db.delete(args.table as any, args.id as any)
    return args.id
  },
})

/**
 * Delete every row matching a single equality condition. Returns the count.
 */
export const deleteWhere = mutation({
  args: {
    table: v.string(),
    field: v.string(),
    value: v.any(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const rows = await ctx.db
      .query(args.table as any)
      .filter((q) => q.eq(q.field(args.field), args.value))
      .take(1000)
    for (const row of rows) {
      await ctx.db.delete(args.table as any, row._id)
    }
    return rows.length
  },
})

/**
 * Insert a document, or patch the existing one when a unique field matches.
 * Returns the `_id` of the written document.
 */
export const upsert = mutation({
  args: {
    table: v.string(),
    matchField: v.string(),
    matchValue: v.any(),
    document: v.any(),
  },
  handler: async (ctx, args) => {
    assertTable(args.table)
    const existing = await ctx.db
      .query(args.table as any)
      .filter((q) => q.eq(q.field(args.matchField), args.matchValue))
      .first()
    if (existing) {
      await ctx.db.patch(args.table as any, existing._id, args.document)
      return existing._id
    }
    return await ctx.db.insert(args.table as any, args.document)
  },
})
