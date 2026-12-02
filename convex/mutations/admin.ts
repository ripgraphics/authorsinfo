import { mutation } from '../_generated/server'
import { v } from 'convex/values'

// Helper: find a row by its `id` field (UUID from Supabase) or by `_id`
async function findById(ctx: any, table: string, id: string): Promise<any | null> {
  const all = await ctx.db.query(table as any).collect()
  return all.find((r: any) => r.id === id || r._id === id) ?? null
}

// Format Types CRUD
export const getFormatTypes = mutation({
  handler: async (ctx) => {
    const rows = await ctx.db.query('format_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

export const addFormatType = mutation({
  args: { name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert('format_types', { name: args.name, description: args.description })
  },
})

export const updateFormatType = mutation({
  args: { id: v.string(), name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'format_types', args.id)
    if (found) {
      await ctx.db.patch(found._id, { name: args.name, description: args.description })
    }
  },
})

export const deleteFormatType = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'format_types', args.id)
    if (found) {
      await ctx.db.delete(found._id)
    }
  },
})

// Binding Types CRUD
export const getBindingTypes = mutation({
  handler: async (ctx) => {
    const rows = await ctx.db.query('binding_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

export const addBindingType = mutation({
  args: { name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert('binding_types', { name: args.name, description: args.description })
  },
})

export const updateBindingType = mutation({
  args: { id: v.string(), name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'binding_types', args.id)
    if (found) {
      await ctx.db.patch(found._id, { name: args.name, description: args.description })
    }
  },
})

export const deleteBindingType = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'binding_types', args.id)
    if (found) {
      await ctx.db.delete(found._id)
    }
  },
})

// Image Types CRUD
export const getImageTypes = mutation({
  handler: async (ctx) => {
    const rows = await ctx.db.query('image_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

export const addImageType = mutation({
  args: { name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert('image_types', { name: args.name, description: args.description })
  },
})

export const updateImageType = mutation({
  args: { id: v.string(), name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'image_types', args.id)
    if (found) {
      await ctx.db.patch(found._id, { name: args.name, description: args.description })
    }
  },
})

export const deleteImageType = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'image_types', args.id)
    if (found) {
      await ctx.db.delete(found._id)
    }
  },
})

// Book Genres CRUD
export const getBookGenres = mutation({
  handler: async (ctx) => {
    const rows = await ctx.db.query('book_genres' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

export const addBookGenre = mutation({
  args: { name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert('book_genres', { name: args.name, description: args.description })
  },
})

export const updateBookGenre = mutation({
  args: { id: v.string(), name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'book_genres', args.id)
    if (found) {
      await ctx.db.patch(found._id, { name: args.name, description: args.description })
    }
  },
})

export const deleteBookGenre = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'book_genres', args.id)
    if (found) {
      await ctx.db.delete(found._id)
    }
  },
})

// Roles CRUD
export const getRoles = mutation({
  handler: async (ctx) => {
    const rows = await ctx.db.query('roles' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

export const addRole = mutation({
  args: { name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert('roles', { name: args.name, description: args.description })
  },
})

export const updateRole = mutation({
  args: { id: v.string(), name: v.string(), description: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'roles', args.id)
    if (found) {
      await ctx.db.patch(found._id, { name: args.name, description: args.description })
    }
  },
})

export const deleteRole = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const found = await findById(ctx, 'roles', args.id)
    if (found) {
      await ctx.db.delete(found._id)
    }
  },
})