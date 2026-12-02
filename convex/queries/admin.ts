import { query } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Book statistics by binding and format types — mirrors admin statistics page.
 */
export const getBookFormatStats = query({
  args: {},
  handler: async (ctx, _args) => {
    const [books, bindingTypes, formatTypes] = await Promise.all([
      ctx.db.query('books').collect(),
      ctx.db.query('binding_types' as any).collect(),
      ctx.db.query('format_types' as any).collect(),
    ])

    // Count books by binding_type_id
    const bindingTypeCounts: Record<string, number> = {}
    for (const book of books) {
      const id = (book as any).binding_type_id
      if (id) {
        bindingTypeCounts[id] = (bindingTypeCounts[id] ?? 0) + 1
      }
    }

    // Count books by format_type_id
    const formatTypeCounts: Record<string, number> = {}
    for (const book of books) {
      const id = (book as any).format_type_id
      if (id) {
        formatTypeCounts[id] = (formatTypeCounts[id] ?? 0) + 1
      }
    }

    // Build binding types with names and counts
    const bindingTypesWithNames = bindingTypes
      .map((type: any) => ({
        name: type.name,
        count: bindingTypeCounts[type._id] ?? 0,
      }))
      .filter((item: any) => item.count > 0)

    // Build format types with names and counts
    const formatTypesWithNames = formatTypes
      .map((type: any) => ({
        name: type.name,
        count: formatTypeCounts[type._id] ?? 0,
      }))
      .filter((item: any) => item.count > 0)

    return { bindingTypesWithNames, formatTypesWithNames }
  },
})

/**
 * Check if the current user is an admin (role === 'admin' or 'super_admin').
 */
export const isAdmin = query({
  args: {},
  handler: async (ctx, _args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) return false

    const user = await ctx.db.get('users', userId as never)
    if (!user) return false

    const role = (user as { role?: string }).role ?? 'user'
    return role === 'admin' || role === 'super_admin'
  },
})

/**
 * List binding types — mirrors GET /api/admin/binding-types.
 */
export const listBindingTypes = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('binding_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List countries — mirrors GET /api/countries.
 */
export const listCountries = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('countries' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List format types — mirrors GET /api/admin/format-types.
 */
export const listFormatTypes = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('format_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List statuses — mirrors GET /api/admin/statuses.
 */
export const listStatuses = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('statuses' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List image types — mirrors GET /api/admin/image-types.
 */
export const listImageTypes = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('image_types' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List book genres — mirrors GET /api/admin/book-genres.
 */
export const listBookGenres = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('book_genres' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List roles — mirrors GET /api/admin/roles.
 */
export const listRoles = query({
  args: {},
  handler: async (ctx, _args) => {
    const rows = await ctx.db.query('roles' as any).collect()
    return rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
  },
})

/**
 * List publishers — mirrors GET /api/admin/publishers.
 */
export const listAdminPublishers = query({
  args: { search: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let rows = await ctx.db.query('publishers' as any).collect()
    if (args.search) {
      const s = args.search.toLowerCase()
      rows = rows.filter((r: any) => (r.name ?? '').toLowerCase().includes(s))
    }
    rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
    const limit = args.limit ?? 100
    return rows.slice(0, limit)
  },
})

/**
 * List authors — mirrors GET /api/admin/authors.
 */
export const listAdminAuthors = query({
  args: { search: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let rows = await ctx.db.query('authors' as any).collect()
    if (args.search) {
      const s = args.search.toLowerCase()
      rows = rows.filter((r: any) => (r.name ?? '').toLowerCase().includes(s))
    }
    rows.sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? ''))
    const limit = args.limit ?? 100
    return rows.slice(0, limit)
  },
})

/**
 * Platform stats — mirrors GET /api/admin/stats.
 */
export const getPlatformStats = query({
  args: {},
  handler: async (ctx, _args) => {
    const [
      users,
      books,
      authors,
      groups,
      readingProgress,
      reviews,
      posts,
      events,
    ] = await Promise.all([
      ctx.db.query('users').collect(),
      ctx.db.query('books').collect(),
      ctx.db.query('authors').collect(),
      ctx.db.query('groups' as any).collect(),
      ctx.db.query('reading_progress').collect(),
      ctx.db.query('reviews').collect(),
      ctx.db.query('posts').collect(),
      ctx.db.query('events' as any).collect(),
    ])

    return {
      totalUsers: users.length,
      totalBooks: books.length,
      totalAuthors: authors.length,
      totalGroups: groups.length,
      totalReadingProgress: readingProgress.length,
      totalReviews: reviews.length,
      totalPosts: posts.length,
      totalEvents: events.length,
    }
  },
})

/**
 * Content stats — mirrors getContentStats Server Action.
 */
export const getContentStats = query({
  args: {},
  handler: async (ctx, _args) => {
    const [books, authors, publishers, users, reviews] = await Promise.all([
      ctx.db.query('books').collect(),
      ctx.db.query('authors').collect(),
      ctx.db.query('publishers').collect(),
      ctx.db.query('users').collect(),
      ctx.db.query('reviews').collect(),
    ])

    return {
      booksCount: books.length,
      authorsCount: authors.length,
      publishersCount: publishers.length,
      usersCount: users.length,
      reviewsCount: reviews.length,
    }
  },
})

/**
 * Recent content — mirrors getRecentContent Server Action.
 */
export const getRecentContent = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const days = args.days ?? 30
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000

    const [books, authors, publishers] = await Promise.all([
      ctx.db.query('books').collect(),
      ctx.db.query('authors').collect(),
      ctx.db.query('publishers').collect(),
    ])

    const recentBooks = books
      .filter((b: any) => (b.createdAt ?? 0) >= cutoff)
      .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(0, 5)
      .map((b: any) => ({ id: b.supabaseId ?? b._id, title: b.title, createdAt: b.createdAt }))

    const recentAuthors = authors
      .filter((a: any) => (a.createdAt ?? 0) >= cutoff)
      .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(0, 5)
      .map((a: any) => ({ id: a.supabaseId ?? a._id, name: a.name, createdAt: a.createdAt }))

    const recentPublishers = publishers
      .filter((p: any) => (p.createdAt ?? 0) >= cutoff)
      .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(0, 5)
      .map((p: any) => ({ id: p.supabaseId ?? p._id, name: p.name, createdAt: p.createdAt }))

    return { recentBooks, recentAuthors, recentPublishers }
  },
})

/**
 * Content growth trends — mirrors getContentGrowthTrends Server Action.
 */
export const getContentGrowthTrends = query({
  args: { months: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const months = args.months ?? 6
    const now = Date.now()

    const [books, authors] = await Promise.all([
      ctx.db.query('books').collect(),
      ctx.db.query('authors').collect(),
    ])

    const bookGrowth = []
    const authorGrowth = []

    for (let i = 0; i < months; i++) {
      const monthStart = new Date(now)
      monthStart.setMonth(monthStart.getMonth() - months + i)
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)

      const monthEnd = new Date(monthStart)
      monthEnd.setMonth(monthEnd.getMonth() + 1)

      const bookCount = books.filter(
        (b: any) => (b.createdAt ?? 0) >= monthStart.getTime() && (b.createdAt ?? 0) < monthEnd.getTime()
      ).length

      const authorCount = authors.filter(
        (a: any) => (a.createdAt ?? 0) >= monthStart.getTime() && (a.createdAt ?? 0) < monthEnd.getTime()
      ).length

      bookGrowth.push({
        month: monthStart.toLocaleString('default', { month: 'short' }),
        count: bookCount,
      })

      authorGrowth.push({
        month: monthStart.toLocaleString('default', { month: 'short' }),
        count: authorCount,
      })
    }

    return { bookGrowth, authorGrowth }
  },
})

/**
 * Popular content — mirrors getPopularContent Server Action.
 */
export const getPopularContent = query({
  args: {},
  handler: async (ctx, _args) => {
    const [books, reviews, bookAuthors, authors] = await Promise.all([
      ctx.db.query('books').collect(),
      ctx.db.query('reviews').collect(),
      ctx.db.query('book_authors').collect(),
      ctx.db.query('authors').collect(),
    ])

    // Top rated books
    const topRatedBooks = books
      .filter((b: any) => b.averageRating != null)
      .sort((a: any, b: any) => (b.averageRating ?? 0) - (a.averageRating ?? 0))
      .slice(0, 5)
      .map((b: any) => ({ id: b.supabaseId ?? b._id, title: b.title, averageRating: b.averageRating }))

    // Most reviewed books
    const reviewCounts = new Map<string, number>()
    for (const r of reviews) {
      const bid = r.bookId || r.book_id
      if (bid) reviewCounts.set(bid, (reviewCounts.get(bid) ?? 0) + 1)
    }
    const mostReviewedBooks = Array.from(reviewCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([bookId, count]) => {
        const b = books.find((x: any) => (x.supabaseId ?? x._id) === bookId || x._id === bookId)
        return { id: bookId, title: b?.title ?? 'Unknown', reviewCount: count }
      })

    // Prolific authors
    const authorBookCounts = new Map<string, number>()
    for (const ba of bookAuthors) {
      const aid = ba.authorId || ba.author_id
      if (aid) authorBookCounts.set(aid, (authorBookCounts.get(aid) ?? 0) + 1)
    }
    const sortedAuthors = Array.from(authorBookCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    const authorMap = new Map(authors.map((a: any) => [a.supabaseId ?? a._id, a.name]))
    const prolificAuthors = sortedAuthors.map(([authorId, count]) => ({
      authorId,
      name: authorMap.get(authorId) ?? 'Unknown',
      bookCount: count,
    }))

    return { topRatedBooks, mostReviewedBooks, prolificAuthors }
  },
})

/**
 * User engagement metrics — mirrors getUserEngagementMetrics Server Action.
 */
export const getUserEngagementMetrics = query({
  args: {},
  handler: async (ctx, _args) => {
    const [readingChallenges, reviews] = await Promise.all([
      ctx.db.query('reading_challenges' as any).collect(),
      ctx.db.query('reviews').collect(),
    ])

    const totalChallenges = readingChallenges.length
    const totalGoals = readingChallenges.reduce(
      (sum: number, c: any) => sum + (c.goal ?? 0), 0
    )
    const totalBooksRead = readingChallenges.reduce(
      (sum: number, c: any) => sum + (c.booksRead ?? 0), 0
    )

    const ratingCounts = new Map<number, number>()
    for (const r of reviews) {
      const rating = r.rating
      if (rating != null) ratingCounts.set(rating, (ratingCounts.get(rating) ?? 0) + 1)
    }
    const reviewStats = Array.from(ratingCounts.entries()).map(([rating, count]) => ({
      rating,
      count,
    }))

    return {
      readingChallenges: {
        totalChallenges,
        totalGoals,
        totalBooksRead,
        completionRate: totalGoals > 0 ? (totalBooksRead / totalGoals) * 100 : 0,
      },
      readingStatusCounts: [] as { status: string; count: number }[],
      reviewStats,
    }
  },
})

/**
 * System health metrics — mirrors getSystemHealthMetrics Server Action.
 */
export const getSystemHealthMetrics = query({
  args: {},
  handler: async (ctx, _args) => {
    const images = await ctx.db.query('images').collect()
    const imageCount = images.length

    return {
      storage: {
        imageCount,
        estimatedSize: imageCount * 2,
      },
      errorLogs: [],
    }
  },
})


/**
 * Enterprise dashboard metrics — combines album, image, analytics, community data.
 */
export const getEnterpriseDashboardMetrics = query({
  args: {},
  handler: async (ctx) => {
    // Collect all needed data in parallel-ish fashion (sequential but fast)
    const albums = await ctx.db.query('photo_albums' as any).collect()
    const images = await ctx.db.query('album_images' as any).collect()
    const photoAnalytics = await ctx.db.query('photo_analytics' as any).collect()
    const aiAnalysis = await ctx.db.query('ai_image_analysis' as any).collect()
    const processingJobs = await ctx.db.query('image_processing_jobs' as any).collect()
    const community = await ctx.db.query('photo_community' as any).collect()
    const monetization = await ctx.db.query('photo_monetization' as any).filter(q => q.eq(q.field('status'), 'completed')).take(1000)

    // Calculate metrics
    const totalAlbums = albums.length
    const totalImages = images.length
    const totalViews = photoAnalytics.filter((a: any) => a.event_type === 'view').length
    const totalLikes = photoAnalytics.filter((a: any) => a.event_type === 'like').length
    const totalShares = photoAnalytics.filter((a: any) => a.event_type === 'share').length
    const totalRevenue = (monetization as any[]).reduce((sum: number, m: any) => sum + (m.amount || 0), 0)
    const totalSubscribers = albums.filter((a: any) => a.premium_content).length
    const communityScore = community.length ? Math.min(community.length / 100, 1) : 0
    const aiAnalysisCount = aiAnalysis.length
    const processingJobsCount = processingJobs.filter((p: any) => p.status === 'pending').length

    return {
      totalAlbums,
      totalImages,
      totalViews,
      totalLikes,
      totalShares,
      totalRevenue,
      totalSubscribers,
      communityScore,
      aiAnalysisCount,
      processingJobs: processingJobsCount,
      downloadCount: photoAnalytics.filter((a: any) => a.event_type === 'download').length,
      commentCount: community.filter((c: any) => c.interaction_type === 'comment').length,
      followerCount: community.filter((c: any) => c.interaction_type === 'follow').length,
    }
  },
})
