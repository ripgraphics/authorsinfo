import { query } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'
import { enrichBooksWithCovers } from '../shared/bookCovers'
import { loadFriendshipsFor, resolveUserKey } from '../shared/friends'

/**
 * List user's shelves with book counts — mirrors `GET /api/shelves`.
 *
 * Default shelves ("Want to Read" / "Currently Reading" / "Read") are
 * synthesized on read when the owner has no stored rows for them, counting
 * books from `reading_progress` by status (the old Supabase route created
 * them lazily; Convex reads stay read-only).
 */
export const listShelves = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let user = (
      await ctx.db
        .query('users')
        .filter(q => q.or(q.eq(q.field('supabaseId'), args.userId), q.eq(q.field('_id'), args.userId)))
        .take(1)
    )[0]
    if (!user) {
      // Try permalink (profile URLs use handles like alice.anderson)
      user = (
        await ctx.db.query('users').filter(q => q.eq(q.field('permalink'), args.userId)).take(1)
      )[0]
    }
    if (!user) return { shelves: [], count: 0 }

    const key = user.supabaseId ?? user._id
    // Shelf rows may be stored under either the user's Convex _id or their
    // legacy Supabase UUID key — collect by both.
    const allKeys = user.supabaseId ? [user._id, user.supabaseId] : [user._id]
    const all = (await ctx.db
      .query('custom_shelves' as any)
      .filter(q => q.or(...allKeys.map((k) => q.eq(q.field('user_id'), k))))
      .collect()) as any[]

    const statusMap: Record<string, string> = {
      'Want to Read': 'not_started',
      'Currently Reading': 'in_progress',
      Read: 'completed',
    }

    // Count owner's reading_progress rows per status
    const progressAll = (await ctx.db.query('reading_progress' as any).collect()) as any[]
    const ownerProgress = progressAll.filter(
      (rp: any) => (rp.user_id ?? rp.userId) === key,
    )
    const statusCounts: Record<string, number> = {}
    for (const rp of ownerProgress) {
      const s = rp.status ?? 'unknown'
      statusCounts[s] = (statusCounts[s] ?? 0) + 1
    }

    // Count shelf_books rows per shelf
    const shelfBookCounts = new Map<string, number>()
    const shelfBooksAll = (await ctx.db.query('shelf_books' as any).collect()) as any[]
    for (const sb of shelfBooksAll) {
      shelfBookCounts.set(sb.shelf_id, (shelfBookCounts.get(sb.shelf_id) ?? 0) + 1)
    }

    const storedNames = new Set(all.map((s: any) => s.name))
    const bookCountFor = (s: any): number =>
      s.is_default ? (statusCounts[statusMap[s.name]] ?? 0) : (shelfBookCounts.get(s._id) ?? 0)

    const shelves = all.map((s: any) => ({
      id: s._id,
      name: s.name,
      description: s.description,
      icon: s.icon,
      color: s.color,
      isDefault: s.is_default ?? false,
      isPublic: s.is_public,
      displayOrder: s.display_order,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      bookCount: bookCountFor(s),
    }))

    // Synthesize missing default shelves. Ids are owner-scoped
    // (`default-<ownerKey>-<status>`) so two users' "Read" shelves never
    // collide when a detail fetch resolves the id back to a user's progress.
    const defaults = [
      { name: 'Want to Read', status: 'not_started', displayOrder: 0 },
      { name: 'Currently Reading', status: 'in_progress', displayOrder: 1 },
      { name: 'Read', status: 'completed', displayOrder: 2 },
    ]
    for (const d of defaults) {
      if (!storedNames.has(d.name)) {
        shelves.push({
          id: `default-${key}-${d.status}`,
          name: d.name,
          description: `Books with status: ${d.status}`,
          icon: null,
          color: null,
          isDefault: true,
          isPublic: true,
          displayOrder: d.displayOrder,
          createdAt: null,
          updatedAt: null,
          bookCount: statusCounts[d.status] ?? 0,
        })
      }
    }

    shelves.sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      shelves: shelves.slice(offset, offset + limit),
      count: shelves.length,
    }
  },
})

/**
 * Get shelf details with books — mirrors `GET /api/shelves/:id`.
 *
 * `viewerId` comes from the route (which knows the auth session). Default
 * shelves derive their books from the owner's `reading_progress`; non-owners
 * see a row when the owner's `user_privacy_settings.allow_public_reading_profile`
 * is on (the profile-page model), or when the row itself is explicitly
 * public/friends/followers-visible to them. Import-era rows have no
 * privacy_level, so they follow the owner's settings rather than being hidden.
 */
export const getShelfById = query({
  args: {
    shelfId: v.string(),
    skip: v.optional(v.number()),
    take: v.optional(v.number()),
    viewerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Shelves are addressed by Convex _id. `listShelves` also synthesizes the
    // three default shelves for owners with no stored rows, using owner-scoped
    // ids of the form `default-<ownerKey>-<status>`; resolve those without a
    // stored row so a list → detail round trip never 404s.
    const syntheticMatch = args.shelfId.match(
      /^default-(.+)-(not_started|in_progress|completed)$/
    )
    const shelfId = ctx.db.normalizeId('custom_shelves' as any, args.shelfId)
    const shelf = shelfId ? ((await ctx.db.get('custom_shelves' as any, shelfId)) as any) : null
    if (!shelf && !syntheticMatch) return null

    const synthetic = syntheticMatch
      ? { ownerKey: syntheticMatch[1], status: syntheticMatch[2] }
      : null

    const isPublic: boolean = synthetic ? true : (shelf.is_public ?? true)

    // Resolve the shelf owner's storage key (legacy user_id columns hold the
    // Supabase UUID when present, else the Convex _id).
    const ownerKey = synthetic ? synthetic.ownerKey : (shelf.user_id ?? shelf.userId ?? null)

    let viewerIsOwner = false
    if (args.viewerId) {
      const viewer = (
        await ctx.db
          .query('users')
          .filter(q =>
            q.or(q.eq(q.field('_id'), args.viewerId), q.eq(q.field('supabaseId'), args.viewerId))
          )
          .take(1)
      )[0]
      viewerIsOwner =
        viewer !== undefined &&
        (ownerKey === (viewer as { _id?: string })._id || ownerKey === (viewer as { supabaseId?: string | null }).supabaseId)
    }

    if (!viewerIsOwner && !isPublic) return null

    const skip = args.skip ?? 0
    const take = Math.min(args.take ?? 20, 100)

    const statusMap: Record<string, string> = {
      'Want to Read': 'not_started',
      'Currently Reading': 'in_progress',
      Read: 'completed',
    }
    const nameByStatus: Record<string, string> = {
      not_started: 'Want to Read',
      in_progress: 'Currently Reading',
      completed: 'Read',
    }
    const status = synthetic ? synthetic.status : statusMap[shelf.name]
    const isDefault = synthetic ? true : (shelf.is_default ?? false)

    const enrichedRaw = await ctx.db.query('books').collect()
    const allBooks = await enrichBooksWithCovers(ctx, enrichedRaw)
    const bookMap = new Map<string, any>()
    for (const b of allBooks) {
      bookMap.set(b._id, b)
      if (b.supabaseId) bookMap.set(b.supabaseId, b)
      if (b.id) bookMap.set(b.id, b)
    }
    const allAuthors = await ctx.db.query('authors').collect()
    const bookAuthorLinks = await ctx.db.query('book_authors' as any).collect()
    const authorNameByBook = new Map<string, string>()
    for (const ba of bookAuthorLinks) {
      const bid = ba.bookId ?? ba.book_id
      const aid = ba.authorId ?? ba.author_id
      if (!bid || authorNameByBook.has(bid)) continue
      const author = allAuthors.find((a: any) => a._id === aid || a.supabaseId === aid)
      if (author) authorNameByBook.set(bid, author.name ?? '')
    }

    const bookFromKey = (key: string | null | undefined) =>
      key ? bookMap.get(key) ?? null : null

    let books: any[] = []
    let count = 0

    if (isDefault) {
      if (status && ownerKey) {
        const progressRows = await ctx.db.query('reading_progress' as any).collect()
        let matched = progressRows.filter(
          (rp: any) => (rp.userId ?? rp.user_id) === ownerKey && rp.status === status
        )
        if (!viewerIsOwner) {
          // Visibility for default-shelf progress: honor the owner's reading
          // profile settings (the same model `getProfilePageData` uses for the
          // profile's Currently Reading section) plus any explicit per-row
          // privacy. Imported rows carry no privacy_level, so a row-only check
          // would hide everything from non-owners while the shelf list
          // advertises a public, non-zero book count.
          const settings = (
            await ctx.db
              .query('user_privacy_settings')
              .filter(q =>
                q.or(
                  q.eq(q.field('user_id'), ownerKey),
                  q.eq(q.field('userId'), ownerKey)
                )
              )
              .take(1)
          )[0]
          const publicBySettings = settings?.allow_public_reading_profile === true

          let isFriend = false
          let isFollowing = false
          if (!publicBySettings && args.viewerId) {
            const viewerKey = await resolveUserKey(ctx, args.viewerId)
            if (viewerKey) {
              const friendships = await loadFriendshipsFor(ctx, viewerKey)
              isFriend = friendships.some(
                f =>
                  f.status === 'accepted' &&
                  ((f.userId === viewerKey && f.friendId === ownerKey) ||
                    (f.userId === ownerKey && f.friendId === viewerKey))
              )
              const follows = await ctx.db.query('follows').take(2000)
              isFollowing = follows.some(
                (f: any) =>
                  (f.followerId ?? f.follower_id) === viewerKey &&
                  (f.followingId ?? f.following_id) === ownerKey
              )
            }
          }

          matched = matched.filter((rp: any) => {
            if (publicBySettings || rp.privacy_level === 'public') return true
            if (
              (settings?.allow_friends_to_see_reading === true || rp.allow_friends === true) &&
              isFriend
            ) {
              return true
            }
            if (
              (settings?.allow_followers_to_see_reading === true || rp.allow_followers === true) &&
              isFollowing
            ) {
              return true
            }
            return false
          })
        }
        matched.sort((a: any, b: any) => String(b.updatedAt ?? b.updated_at ?? '').localeCompare(String(a.updatedAt ?? a.updated_at ?? '')))
        count = matched.length
        books = matched.slice(skip, skip + take).map((rp: any) => {
          const b = bookFromKey(rp.bookId ?? rp.book_id)
          const bookKey = rp.bookId ?? rp.book_id ?? null
          return {
            id: bookKey,
            title: b?.title ?? null,
            cover_url: b?.coverUrl ?? null,
            author: bookKey ? authorNameByBook.get(bookKey) ?? null : null,
            shelfBookId: rp._id,
            displayOrder: 0,
            addedAt: rp.updatedAt ?? rp.updated_at ?? null,
            readingProgress: {
              status: rp.status,
              progress_percentage: rp.progressPercent ?? rp.progress_percentage ?? null,
              current_page: rp.currentPage ?? null,
              total_pages: null,
            },
          }
        })
      }
    } else {
      const shelfBooks = await ctx.db
        .query('shelf_books' as any)
        .filter(q => q.eq(q.field('shelf_id'), args.shelfId))
        .collect()
      shelfBooks.sort((a: any, b: any) => ((a.display_order ?? a.displayOrder ?? 0) - (b.display_order ?? b.displayOrder ?? 0)))
      count = shelfBooks.length
      const paged = shelfBooks.slice(skip, skip + take)
      books = paged.map((sb: any) => {
        const b = bookFromKey(sb.book_id)
        const bookKey = sb.book_id ?? null
        return {
          id: bookKey,
          title: b?.title ?? null,
          cover_url: b?.coverUrl ?? null,
          author: bookKey ? authorNameByBook.get(bookKey) ?? null : null,
          shelfBookId: sb._id,
          displayOrder: sb.display_order ?? 0,
          addedAt: sb.added_at ?? null,
        }
      })
    }

    return {
      id: shelf?._id ?? args.shelfId,
      _id: shelf?._id ?? args.shelfId,
      name: synthetic ? nameByStatus[synthetic.status] : shelf.name,
      description: synthetic
        ? `Books with status: ${synthetic.status}`
        : (shelf.description ?? null),
      icon: synthetic ? null : (shelf.icon ?? null),
      color: synthetic ? null : (shelf.color ?? null),
      is_default: isDefault,
      is_public: isPublic,
      display_order: synthetic ? 0 : (shelf.display_order ?? 0),
      user_id: ownerKey,
      created_at: synthetic ? null : (shelf.created_at ?? null),
      updated_at: synthetic ? null : (shelf.updated_at ?? null),
      books,
      bookCount: count,
      pagination: {
        skip,
        take,
        total: count,
        hasMore: skip + take < count,
      },
    }
  },
})

/**
 * Analytics for a user's shelves — mirrors the missing `/api/shelves/stats`.
 */
export const getShelfStats = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const users = await ctx.db.query('users').collect()
    const user = (users as any[]).find(
      (u) => u._id === args.userId || u.supabaseId === args.userId,
    )
    const key = user ? (user.supabaseId ?? user._id) : args.userId

    const shelves = (await ctx.db.query('custom_shelves' as any)
      .filter(q => q.eq(q.field('user_id'), key))
      .collect()) as any[]

    const progressRows = (await ctx.db.query('reading_progress' as any)
      .filter(q => q.eq(q.field('userId'), key))
      .collect()) as any[]
    // Legacy rows may use user_id instead of userId
    const progressAll = (await ctx.db.query('reading_progress' as any).collect()) as any[]
    const ownerProgress =
      progressRows.length > 0
        ? progressRows
        : progressAll.filter((rp: any) => (rp.user_id ?? rp.userId) === key)

    const statusCounts: Record<string, number> = {}
    for (const rp of ownerProgress) {
      statusCounts[rp.status ?? 'unknown'] = (statusCounts[rp.status ?? 'unknown'] ?? 0) + 1
    }

    const shelfBookCounts = new Map<string, number>()
    const shelfBooks = (await ctx.db.query('shelf_books' as any).collect()) as any[]
    const shelfIds = new Set(shelves.map((s) => s._id))
    for (const sb of shelfBooks) {
      if (!shelfIds.has(sb.shelf_id)) continue
      shelfBookCounts.set(sb.shelf_id, (shelfBookCounts.get(sb.shelf_id) ?? 0) + 1)
    }

    const bookCountFor = (s: any): number => {
      if (s.is_default) {
        const statusMap: Record<string, string> = {
          'Want to Read': 'not_started',
          'Currently Reading': 'in_progress',
          Read: 'completed',
        }
        return statusCounts[statusMap[s.name]] ?? 0
      }
      return shelfBookCounts.get(s._id) ?? 0
    }

    const totalBooks = shelves.reduce((sum, s) => sum + bookCountFor(s), 0)
    const totalShelves = shelves.length
    const averageBooksPerShelf = totalShelves > 0 ? Math.round(totalBooks / totalShelves) : 0
    const totalInProgress =
      (statusCounts.not_started ?? 0) + (statusCounts.in_progress ?? 0) + (statusCounts.completed ?? 0)
    const completionRate =
      totalInProgress > 0 ? Math.round(((statusCounts.completed ?? 0) / totalInProgress) * 100) : 0

    // Reading velocity: books completed this month vs last month
    const now = new Date()
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()
    let booksThisMonth = 0
    let booksLastMonth = 0
    for (const rp of ownerProgress) {
      if (rp.status !== 'completed') continue
      const t = rp.completedAt
        ? new Date(rp.completedAt).getTime()
        : rp.completed_at
          ? new Date(rp.completed_at).getTime()
          : 0
      if (t >= thisMonthStart) booksThisMonth++
      else if (t >= lastMonthStart) booksLastMonth++
    }

    const shelfBreakdown = shelves
      .map((s) => ({ name: s.name, bookCount: bookCountFor(s) }))
      .filter((b) => b.bookCount > 0)
      .map((b) => ({
        ...b,
        percentage: totalBooks > 0 ? Math.round((b.bookCount / totalBooks) * 100) : 0,
      }))

    return {
      totalBooks,
      totalShelves,
      averageBooksPerShelf,
      completionRate,
      readingVelocity: {
        booksThisMonth,
        booksLastMonth,
        trend: booksThisMonth > booksLastMonth ? 'up' : booksThisMonth < booksLastMonth ? 'down' : 'stable',
      },
      genreDistribution: [] as Array<{ genre: string; count: number; percentage: number }>,
      shelfBreakdown,
    }
  },
})

/**
 * Count books shared between a shelf and the viewer's own books.
 */
export const getBooksInCommon = query({
  args: { shelfId: v.string(), viewerId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (!args.viewerId) return { count: 0 }

    // Same id rules as getShelfById: stored Convex _id or synthesized
    // `default-<ownerKey>-<status>` id from listShelves.
    const syntheticMatch = args.shelfId.match(
      /^default-(.+)-(not_started|in_progress|completed)$/
    )
    const shelfId = ctx.db.normalizeId('custom_shelves' as any, args.shelfId)
    const shelf = shelfId ? ((await ctx.db.get('custom_shelves' as any, shelfId)) as any) : null
    if (!shelf && !syntheticMatch) return { count: 0 }

    const statusMap: Record<string, string> = {
      'Want to Read': 'not_started',
      'Currently Reading': 'in_progress',
      Read: 'completed',
    }

    const ownerKey = syntheticMatch ? syntheticMatch[1] : (shelf.user_id ?? shelf.userId ?? null)
    const isDefault = syntheticMatch ? true : (shelf.is_default ?? false)
    const status = syntheticMatch ? syntheticMatch[2] : statusMap[shelf.name]

    let shelfBookIds = new Set<string>()
    if (isDefault) {
      if (!status || !ownerKey) return { count: 0 }
      const rows = (await ctx.db.query('reading_progress' as any).collect()) as any[]
      for (const rp of rows) {
        if ((rp.user_id ?? rp.userId) === ownerKey && rp.status === status) {
          shelfBookIds.add(rp.book_id ?? rp.bookId)
        }
      }
    } else {
      const rows = await ctx.db
        .query('shelf_books' as any)
        .filter(q => q.eq(q.field('shelf_id'), shelfId))
        .collect()
      for (const sb of rows as any[]) shelfBookIds.add(sb.book_id)
    }

    if (shelfBookIds.size === 0) return { count: 0 }

    // Viewer's books: their reading_progress + their shelf_books
    const allProgress = (await ctx.db.query('reading_progress' as any).collect()) as any[]
    const viewerProgress = allProgress.filter((rp: any) => rp.user_id === args.viewerId || rp.userId === args.viewerId)
    const viewerShelves = (await ctx.db
      .query('custom_shelves' as any)
      .filter(q => q.eq(q.field('user_id'), args.viewerId))
      .collect()) as any[]
    const viewerShelfIds = viewerShelves.map((s) => s._id)
    const allShelfBooks = (await ctx.db.query('shelf_books' as any).collect()) as any[]
    const viewerShelfBooks = allShelfBooks.filter((sb: any) => viewerShelfIds.includes(sb.shelf_id))

    const viewerBookIds = new Set<string>()
    for (const rp of viewerProgress) viewerBookIds.add(rp.book_id ?? rp.bookId)
    for (const sb of viewerShelfBooks) viewerBookIds.add(sb.book_id)

    let common = 0
    for (const id of shelfBookIds) if (viewerBookIds.has(id)) common++
    return { count: common }
  },
})
