import type { QueryCtx, MutationCtx } from '../_generated/server'

type AnyCtx = QueryCtx | MutationCtx
type AnyDoc = Record<string, any>

/**
 * Resolve a book cover URL from the `images` table.
 *
 * The `images` rows were imported raw from Supabase; `entity_id` points to
 * legacy Supabase IDs that no longer resolve, and `image_type` is null for
 * many imported rows. Covers are therefore matched on `alt_text`, which is
 * either the plain title or "Entity header cover for book <title>". When
 * multiple matches exist, an explicit `book_cover_front` row wins.
 */
async function buildCoverIndex(ctx: AnyCtx): Promise<Map<string, { url: string; isFront: boolean }>> {
  const allImages: AnyDoc[] = await ctx.db.query('images').collect()
  const index = new Map<string, { url: string; isFront: boolean }>()
  const headerPrefix = 'entity header cover for book '
  for (const img of allImages) {
    const alt = typeof img.alt_text === 'string' ? img.alt_text.trim() : ''
    if (!alt || !img.url) continue
    const isFront = img.image_type === 'book_cover_front'
    let key = alt
    if (alt.toLowerCase().startsWith(headerPrefix)) {
      key = alt.slice(headerPrefix.length)
    }
    const normKey = key.trim().toLowerCase()
    if (!normKey) continue
    const existing = index.get(normKey)
    if (!existing || (isFront && !existing.isFront)) {
      index.set(normKey, { url: img.url, isFront })
    }
  }
  return index
}

/**
 * Attach a `coverUrl` to raw book rows by resolving their title against the
 * images table. Existing `book.coverUrl` values are kept as a fallback.
 */
export async function enrichBooksWithCovers(
  ctx: AnyCtx,
  books: AnyDoc[],
): Promise<AnyDoc[]> {
  const index = await buildCoverIndex(ctx)
  return books.map((book) => {
    const title = String(book.title ?? '').trim().toLowerCase()
    const coverUrl = index.get(title)?.url || book.coverUrl
    return { ...book, coverUrl }
  })
}
