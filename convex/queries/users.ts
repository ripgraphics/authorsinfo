import { query } from '../_generated/server'
import { v } from 'convex/values'
import { loadFriendshipsFor, otherParty, resolveUserKey } from '../shared/friends'
import { resolveAvatarUrls, resolveCoverUrls } from '../shared/images'
import { enrichBooksWithCovers } from '../shared/bookCovers'

const PLACEHOLDER_AVATAR = '/placeholder.svg?height=200&width=200'
const PLACEHOLDER_COVER = '/placeholder.svg?height=400&width=1200'

/** A user row can be addressed by Supabase UUID, Convex _id, or permalink. */
const userKeyOf = (u: any): string => u.supabaseId ?? u.id ?? u._id

/** Resolve a book cover URL from `books.cover_image_id` or `images`. */
function resolveBookCoverUrl(book: any, imageById: Map<string, string>): string | null {
  if (book.coverUrl) return book.coverUrl as string
  const coverId = book.cover_image_id ?? book.coverImageId
  if (coverId && imageById.has(coverId)) return imageById.get(coverId) as string
  return null
}

/**
 * Everything the profile page renders, in a single round trip.
 *
 * Merges what used to be ~350 lines of sequential Supabase queries in
 * `app/profile/[id]/page.tsx` into one reactive Convex query.
 */
export const getProfilePageData = query({
  args: {
    id: v.string(),
    viewerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Resolve the profile owner: Supabase UUID, Convex _id, or permalink.
    const allUsers = await ctx.db.query('users').take(1000)
    const user =
      allUsers.find(
        (u: any) =>
          u.supabaseId === args.id || u._id === args.id || u.permalink === args.id
      ) ?? null

    if (!user) return null

    const ownerKey = userKeyOf(user)
    const viewerKey = args.viewerId ? ((await resolveUserKey(ctx, args.viewerId)) ?? null) : null
    const isOwner = viewerKey !== null && viewerKey === ownerKey

    // Block check — either direction hides the profile.
    if (viewerKey && !isOwner) {
      const blocks = await ctx.db.query('blocks').take(500)
      const blocked = blocks.some(
        (b: any) =>
          (b.user_id === viewerKey && b.blocked_user_id === ownerKey) ||
          (b.user_id === ownerKey && b.blocked_user_id === viewerKey)
      )
      if (blocked) return null
    }

    // --- Friends -----------------------------------------------------------
    const friendships = await loadFriendshipsFor(ctx, ownerKey)
    const accepted = friendships.filter(f => f.status === 'accepted')
    const friendsCount = accepted.length

    const userMap = new Map<string, any>()
    for (const u of allUsers) {
      if (u.supabaseId) userMap.set(u.supabaseId, u)
      userMap.set(u._id, u)
    }

    // Batch-resolve avatars for the owner, every friend and every follower in a
    // single pass so the lists render real photos instead of initials.
    const followsAll = await ctx.db.query('follows').take(2000)
    const allFollowerIds = followsAll
      .filter((f: any) => (f.followingId ?? f.following_id) === ownerKey)
      .map((f: any) => f.followerId ?? f.follower_id)
      .filter(Boolean)

    const relatedUserIds = new Set<string>([ownerKey, ...allFollowerIds])
    for (const row of accepted) relatedUserIds.add(otherParty(row, ownerKey))

    const avatarByUser = await resolveAvatarUrls(ctx, [...relatedUserIds])

    const friends = accepted
      .map(row => {
        const otherId = otherParty(row, ownerKey)
        const friend = userMap.get(otherId)
        if (!friend) return null
        const friendKey = userKeyOf(friend)
        return {
          id: friendKey,
          name: friend.name ?? '',
          email: friend.email ?? null,
          avatar_url: avatarByUser.get(friendKey) ?? avatarByUser.get(otherId) ?? null,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .slice(0, 100)

    // --- Followers ---------------------------------------------------------
    const followers = allFollowerIds
      .map((id: string) => {
        const follower = userMap.get(id)
        if (!follower) return null
        const followerKey = userKeyOf(follower)
        return {
          id: followerKey,
          name: follower.name ?? '',
          email: follower.email ?? null,
          avatar_url: avatarByUser.get(followerKey) ?? avatarByUser.get(id) ?? null,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .slice(0, 100)

    // Mutual friends: accepted friends of the viewer who are also friends of the owner.
    let mutualFriendsCount = 0
    if (viewerKey && !isOwner) {
      const viewerFriendships = await loadFriendshipsFor(ctx, viewerKey)
      const viewerFriends = new Set(
        viewerFriendships
          .filter(f => f.status === 'accepted')
          .map(f => otherParty(f, viewerKey))
      )
      mutualFriendsCount = accepted.filter(f => viewerFriends.has(otherParty(f, ownerKey))).length
    }

    // --- Books and reading progress ---------------------------------------
    const progressRows = await ctx.db.query('reading_progress').take(2000)
    const ownerProgress = progressRows
      .filter((p: any) => (p.userId ?? p.user_id) === ownerKey)
      .sort((a: any, b: any) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

    const booksRead = ownerProgress.filter((p: any) => p.status === 'completed').length

    const allBooksRaw = await ctx.db.query('books').take(2000)
    const allBooks = await enrichBooksWithCovers(ctx, allBooksRaw)
    const bookKey = (b: any) => b.supabaseId ?? b.id ?? b._id
    const booksById = new Map(allBooks.map((b: any) => [bookKey(b), b]))

    const allImages = await ctx.db.query('images').take(3000)
    const imageUrlById = new Map<string, string>()
    for (const image of allImages) {
      if (image.id && image.url) imageUrlById.set(image.id, image.url)
      if (image._id && image.url) imageUrlById.set(image._id, image.url)
    }

    const bookAuthors = await ctx.db.query('book_authors').take(3000)
    const authors = await ctx.db.query('authors').take(2000)

    const authorByBookId = new Map<string, { id: string; name: string }>()
    for (const link of bookAuthors) {
      const bookId = link.bookId ?? link.book_id
      const authorId = link.authorId ?? link.author_id
      if (!bookId || authorByBookId.has(bookId)) continue
      const author = authors.find((a: any) => a.id === authorId || a._id === authorId)
      if (author) {
        authorByBookId.set(bookId, { id: author.id ?? author._id, name: author.name ?? '' })
      }
    }

    const books = ownerProgress.slice(0, 100).map((rp: any) => {
        const bookId = rp.bookId ?? rp.book_id
        const book = booksById.get(bookId)
        if (!book) return null

        return {
          id: bookKey(book),
          title: book.title ?? '',
          coverImageUrl: resolveBookCoverUrl(book, imageUrlById),
          status: rp.status ?? null,
          rating: rp.rating ?? null,
          progress_percentage: rp.progressPercent ?? rp.progress_percentage ?? null,
          author: authorByBookId.get(bookId) ?? null,
        }
      })

    // --- Currently reading (owner + privacy checks) -----------------------
    const privacyRows = await ctx.db.query('user_privacy_settings').take(1000)
    const settings = privacyRows.find((s: any) => (s.user_id ?? s.userId) === ownerKey)

    let canViewProgress = isOwner
    if (!isOwner) {
      if (!viewerKey) {
        canViewProgress = settings?.allow_public_reading_profile === true
      } else {
        const viewerFriendships = await loadFriendshipsFor(ctx, viewerKey)
        const isFriend = viewerFriendships.some(
          f =>
            f.status === 'accepted' &&
            ((f.userId === viewerKey && f.friendId === ownerKey) ||
              (f.userId === ownerKey && f.friendId === viewerKey))
        )
        const isFollowing = followsAll.some(
          (f: any) => (f.followerId ?? f.follower_id) === viewerKey && (f.followingId ?? f.following_id) === ownerKey
        )
        canViewProgress =
          settings?.allow_public_reading_profile === true ||
          (settings?.allow_friends_to_see_reading === true && isFriend) ||
          (settings?.allow_followers_to_see_reading === true && isFollowing)
      }
    }

    const currentlyReadingBooks = canViewProgress
      ? ownerProgress
          .filter((p: any) => p.status === 'in_progress')
          .slice(0, 5)
          .map((rp: any) => {
            const bookId = rp.bookId ?? rp.book_id
            const book = booksById.get(bookId)
            if (!book) return null

            const currentPage = rp.currentPage ?? rp.current_page ?? null
            const totalPages = book.pageCount ?? book.pages ?? null

            let percentage: number | null = null
            if (
              typeof currentPage === 'number' &&
              currentPage > 0 &&
              typeof totalPages === 'number' &&
              totalPages > 0
            ) {
              percentage = Math.round((currentPage / totalPages) * 100)
            } else if (typeof rp.progressPercent === 'number') {
              percentage = rp.progressPercent
            } else if (typeof rp.progress_percentage === 'number') {
              percentage = rp.progress_percentage
            }

            return {
              id: bookKey(book),
              title: book.title ?? '',
              permalink: book.permalink ?? null,
              coverImageUrl: resolveBookCoverUrl(book, imageUrlById),
              progress_percentage: percentage,
              currentPage,
              totalPages,
              author: authorByBookId.get(bookId) ?? null,
            }
          })
          .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      : []

    const coverByUser = await resolveCoverUrls(ctx, [ownerKey])
    const avatarUrl = avatarByUser.get(ownerKey) ?? null
    const coverUrl = coverByUser.get(ownerKey) ?? null

    return {
      user: {
        id: ownerKey,
        name: user.name ?? '',
        email: user.email ?? null,
        created_at: user.createdAt ?? user.created_at ?? null,
        permalink: user.permalink ?? null,
        location: user.location ?? null,
        website: user.website ?? null,
      },
      userStats: {
        booksRead,
        friendsCount,
        followersCount: allFollowerIds.length,
        mutualFriendsCount,
        location: user.location ?? null,
        website: user.website ?? null,
        joinedDate: user.createdAt ?? user.created_at ?? '',
      },
      avatarUrl: avatarUrl ?? PLACEHOLDER_AVATAR,
      coverImageUrl: coverUrl ?? PLACEHOLDER_COVER,
      followers,
      followersCount: allFollowerIds.length,
      friends,
      friendsCount,
      books: books.filter((entry): entry is NonNullable<typeof entry> => entry !== null),
      currentlyReadingBooks,
      isOwner,
    }
  },
})

/**
 * Get a user by ID (Supabase UUID or Convex _id) or permalink
 */
export const getUser = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // Try Supabase UUID or Convex _id
    let results = await ctx.db
      .query('users')
      .filter(q => q.or(q.eq(q.field('supabaseId'), args.id), q.eq(q.field('_id'), args.id)))
      .take(1)
    let user = results[0]

    if (!user) {
      // Try permalink
      results = await ctx.db
        .query('users')
        .filter(q => q.eq(q.field('permalink'), args.id))
        .take(1)
      user = results[0]
    }

    return user ?? null
  },
})

/**
 * List users with optional filters
 */
export const listUsers = query({
  args: {},
  handler: async (ctx, _args) => {
    return await ctx.db.query('users').take(500)
  },
})

/**
 * Get profile for a user
 */
export const getProfile = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const results = await ctx.db
      .query('profiles')
      .filter(q => q.eq(q.field('userId'), args.userId))
      .take(1)
    return results[0] ?? null
  },
})

/**
 * Get user's reading statistics
 */
export const getUserStats = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const userKey = await resolveUserKey(ctx, args.userId)
    if (!userKey) return { completedBooks: 0, totalFriends: 0, followersCount: 0 }

    const progress = await ctx.db.query('reading_progress').take(500)
    const friendships = await loadFriendshipsFor(ctx, userKey)
    const follows = await ctx.db.query('follows').take(500)

    const completedBooks = progress.filter(
      p => (p.userId ?? p.user_id) === userKey && p.status === 'completed'
    ).length

    const totalFriends = friendships.filter(f => f.status === 'accepted').length

    const followersCount = follows.filter(f => f.followingId === userKey).length

    return { completedBooks, totalFriends, followersCount }
  },
})

/**
 * Get currently reading books for a user with privacy filtering
 */
export const getCurrentlyReadingBooksForUser = query({
  args: {
    profileOwnerId: v.string(),
    viewerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const ownerKey = await resolveUserKey(ctx, args.profileOwnerId)
    if (!ownerKey) return []
    const viewerKey = args.viewerId ? await resolveUserKey(ctx, args.viewerId) : null

    const isOwner = viewerKey !== null && viewerKey === ownerKey

    // Get user privacy settings (imported table uses snake_case columns)
    const privacySettings = await ctx.db.query('user_privacy_settings').collect()
    const settings = privacySettings.find(
      (s: any) => (s.user_id ?? s.userId) === ownerKey
    )

    // Determine if viewer can see reading progress
    let canViewProgress = isOwner
    if (!isOwner) {
      if (!viewerKey) {
        canViewProgress = settings?.allow_public_reading_profile === true
      } else {
        const friendships = await loadFriendshipsFor(ctx, viewerKey)
        const isFriend = friendships.some(
          f =>
            f.status === 'accepted' &&
            ((f.userId === viewerKey && f.friendId === ownerKey) ||
              (f.userId === ownerKey && f.friendId === viewerKey))
        )

        const follows = await ctx.db.query('follows').collect()
        const isFollowing = follows.some(
          (f: any) => f.followerId === viewerKey && f.followingId === ownerKey
        )

        canViewProgress =
          settings?.allow_public_reading_profile === true ||
          (settings?.allow_friends_to_see_reading === true && isFriend) ||
          (settings?.allow_followers_to_see_reading === true && isFollowing)
      }
    }
    
    if (!canViewProgress) {
      return []
    }
    
    // Fetch reading progress entries with status = 'in_progress'
    const progress = await ctx.db.query('reading_progress').collect()
    const currentlyReadingProgress = progress
      .filter(
        (p: any) =>
          (p.userId ?? p.user_id) === ownerKey && p.status === 'in_progress'
      )
      .sort((a: any, b: any) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

    if (currentlyReadingProgress.length === 0) {
      return []
    }

    // Filter by reading_progress-level privacy if viewer is not the owner
    let filteredProgress = currentlyReadingProgress
    if (!isOwner && viewerKey) {
      const friendships = await loadFriendshipsFor(ctx, viewerKey)
      const isFriend = friendships.some(
        f =>
          f.status === 'accepted' &&
          ((f.userId === viewerKey && f.friendId === ownerKey) ||
            (f.userId === ownerKey && f.friendId === viewerKey))
      )

      const follows = await ctx.db.query('follows').collect()
      const isFollowing = follows.some(
        (f: any) => f.followerId === viewerKey && f.followingId === ownerKey
      )

      filteredProgress = currentlyReadingProgress.filter((rp: any) => {
        return (
          rp.privacyLevel === 'public' ||
          (rp.allowFriends === true && isFriend) ||
          (rp.allowFollowers === true && isFollowing)
        )
      })
    }
    
    if (filteredProgress.length === 0) {
      return []
    }
    
    // Get all book IDs
    const currentlyReadingBookIds = filteredProgress.map((rp: any) => rp.bookId || rp.book_id).filter(Boolean)
    
    if (currentlyReadingBookIds.length === 0) {
      return []
    }
    
    // Fetch books with cover images, permalinks, and pages
    const rawBooks = await ctx.db.query('books').collect()
    const books = await enrichBooksWithCovers(ctx, rawBooks)
    const bookKey = (b: any) => b.supabaseId ?? b.id ?? b._id
    const booksMap = new Map(
      books
        .filter((b: any) => currentlyReadingBookIds.includes(bookKey(b)))
        .map((b: any) => [bookKey(b), b])
    )
    
    // Fetch authors for all currently reading books
    const bookAuthors = await ctx.db.query('book_authors').collect()
    const authors = await ctx.db.query('authors').collect()
    
    const authorMap = new Map<string, any>()
    bookAuthors.forEach((ba: any) => {
      const bookId = ba.bookId || ba.book_id
      const authorId = ba.authorId || ba.author_id
      if (!authorMap.has(bookId)) {
        const author = authors.find((a: any) => a.id === authorId || a._id === authorId)
        if (author) {
          authorMap.set(bookId, { id: author.id || author._id, name: author.name })
        }
      }
    })
    
    // Transform the data to match the structure expected by the client component
    const currentlyReadingBooks = filteredProgress
      .map((rp: any) => {
        const bookId = rp.bookId || rp.book_id
        const book = booksMap.get(bookId)
        if (!book || (!book.id && !book._id && !book.supabaseId)) {
          return null
        }
        
        const author = authorMap.get(bookId) || null
        
        // Calculate progress percentage
        let percentage: number | null = null
        const totalPagesFromBook = book.pages || book.pageCount || null
        
        if (
          rp.currentPage !== null &&
          rp.currentPage !== undefined &&
          rp.currentPage > 0 &&
          totalPagesFromBook !== null &&
          totalPagesFromBook !== undefined &&
          totalPagesFromBook > 0
        ) {
          percentage = Math.round((rp.currentPage / totalPagesFromBook) * 100)
        } else if (typeof rp.progressPercent === 'number') {
          percentage = rp.progressPercent
        } else if (typeof rp.progressPercentage === 'number') {
          percentage = rp.progressPercentage
        }
        
        const currentPage = rp.currentPage !== null && rp.currentPage !== undefined ? rp.currentPage : null
        const totalPages = totalPagesFromBook
        
        return {
          id: book.supabaseId ?? book.id ?? book._id,
          title: book.title,
          permalink: book.permalink || null,
          coverImageUrl: book.coverUrl || book.coverImageId || null,
          progress_percentage: percentage,
          currentPage: currentPage,
          totalPages: totalPages,
          author: author
            ? {
                id: author.id,
                name: author.name,
              }
            : null,
        }
      })
      .filter(Boolean)
      .slice(0, 5) // Limit to 5 books
    
    return currentlyReadingBooks
  },
})

/**
 * Get user's books from reading progress
 */
export const getUserBooks = query({
  args: { userId: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const progress = await ctx.db.query('reading_progress').collect()
    const rawBooks = await ctx.db.query('books').collect()
    const books = await enrichBooksWithCovers(ctx, rawBooks)
    const bookAuthors = await ctx.db.query('book_authors').collect()
    const authors = await ctx.db.query('authors').collect()
    
    const userProgress = progress.filter((p: any) => 
      (p.userId === args.userId || p.user_id === args.userId)
    ).sort((a: any, b: any) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    
    const bookIds = userProgress.map((p: any) => p.bookId || p.book_id).filter(Boolean)
    const bookKey = (b: any) => b.supabaseId ?? b.id ?? b._id
    const booksMap = new Map(
      books.filter((b: any) => bookIds.includes(bookKey(b))).map((b: any) => [bookKey(b), b])
    )
    
    const authorMap = new Map<string, any>()
    bookAuthors.forEach((ba: any) => {
      const bookId = ba.bookId || ba.book_id
      const authorId = ba.authorId || ba.author_id
      if (!authorMap.has(bookId)) {
        const author = authors.find((a: any) => a.id === authorId || a._id === authorId)
        if (author) {
          authorMap.set(bookId, { id: author.id || author._id, name: author.name })
        }
      }
    })
    
    const limit = args.limit ?? 100
    return userProgress
      .slice(0, limit)
      .map((rp: any) => {
        const bookId = rp.bookId || rp.book_id
        const book = booksMap.get(bookId)
        if (!book || (!book.id && !book._id && !book.supabaseId)) return null
        
        const author = authorMap.get(bookId) || null
        
        return {
          id: book.supabaseId ?? book.id ?? book._id,
          title: book.title,
          coverImageUrl: book.coverUrl || book.coverImageId || null,
          status: rp.status,
          progressPercent: rp.progressPercent,
          currentPage: rp.currentPage,
          totalPages: rp.totalPages,
          author: author ? { id: author.id || author._id, name: author.name } : null,
          updatedAt: rp.updatedAt,
        }
      })
      .filter(Boolean)
  },
})

/**
 * Get user's friends
 */
export const getUserFriends = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userKey = await resolveUserKey(ctx, args.userId)
    if (!userKey) return { friends: [], count: 0 }

    const rows = await loadFriendshipsFor(ctx, userKey)
    const accepted = rows.filter(row => row.status === 'accepted')
    if (accepted.length === 0) return { friends: [], count: 0 }

    const users = await ctx.db.query('users').collect()
    const userMap = new Map<string, any>()
    for (const u of users) {
      if (u.supabaseId) userMap.set(u.supabaseId, u)
      userMap.set(u._id, u)
    }

    const friendsList = accepted
      .map(row => {
        const otherId = otherParty(row, userKey)
        const user = userMap.get(otherId)
        return user
          ? {
              id: (user.supabaseId as string | null) ?? user._id,
              name: user.name,
              email: user.email,
            }
          : null
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit

    return {
      friends: friendsList.slice(offset, offset + limit),
      count: friendsList.length,
    }
  },
})

/**
 * Get user's followers
 */
export const getUserFollowers = query({
  args: { userId: v.string(), page: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const follows = await ctx.db.query('follows').collect()
    const users = await ctx.db.query('users').collect()
    
    const followerIds = follows
      .filter((f: any) => f.followingId === args.userId || f.following_id === args.userId)
      .map((f: any) => f.followerId || f.follower_id)
    
    const followersList = followerIds.map((id: string) => {
      const user = users.find((u: any) => u.id === id || u._id === id)
      return user ? { id: user.id || user._id, name: user.name, email: user.email } : null
    }).filter(Boolean)
    
    const page = args.page ?? 1
    const limit = args.limit ?? 50
    const offset = (page - 1) * limit
    
    return {
      followers: followersList.slice(offset, offset + limit),
      count: followersList.length,
    }
  },
})