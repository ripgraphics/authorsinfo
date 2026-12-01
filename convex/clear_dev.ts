import { internalMutation } from './_generated/server'
import { v } from 'convex/values'

/**
 * Delete all rows the dev seed creates.
 *
 * INTERNAL mutation: only invocable from the CLI, never from a browser client.
 *
 * DANGER: this wipes the listed tables. It is intended for the LOCAL dev
 * deployment only. To prevent it ever being run against production by
 * accident, it requires an explicit confirmation phrase — there is no default.
 *
 * Usage (local only):
 *   npx convex run clear_dev:clearDevData '{"confirm":"DELETE_LOCAL_ONLY"}'
 */
export const clearDevData = internalMutation({
  args: { confirm: v.string() },
  handler: async (ctx, args) => {
    if (args.confirm !== 'DELETE_LOCAL_ONLY') {
      throw new Error(
        'Refusing to clear data. Pass {"confirm":"DELETE_LOCAL_ONLY"} and make sure you are pointed at the local deployment.'
      )
    }
    const tables = [
      'users',
      'friends',
      'books',
      'authors',
      'book_authors',
      'reading_progress',
      'follows',
      'images',
      'user_privacy_settings',
    ] as const
    const cleared: Record<string, number> = {}
    for (const table of tables) {
      const rows = await ctx.db.query(table).collect()
      for (const row of rows) {
        await ctx.db.delete(row._id)
      }
      cleared[table] = rows.length
    }
    return cleared
  },
})