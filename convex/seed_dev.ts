import { internalMutation } from './_generated/server'

/**
 * Seed a small, realistic dataset into the LOCAL dev deployment only.
 *
 * INTERNAL mutation: it can only be invoked from the CLI (`npx convex run`),
 * never from a browser client, so a deployed site cannot be seeded by a
 * stranger hitting the deployment URL.
 *
 * Mirrors the shapes found in the imported production data:
 *  - `users` keyed by `supabaseId` (UUID) plus Convex `_id`
 *  - `friends` with snake_case columns (user_id, friend_id, status, ...)
 *  - `reading_progress` with camelCase columns (userId, bookId, status)
 *  - `follows` with camelCase (followerId, followingId)
 *  - `images` with metadata.entity_type / metadata.image_type
 *
 * Run with: npx convex run seed_dev:seed
 */
export const seed = internalMutation({
  args: {},
  handler: async ctx => {
    const now = Date.now()

    const userA = await ctx.db.insert('users', {
      supabaseId: 'aaaaaaaa-1111-4111-8111-111111111111',
      name: 'Alice Anderson',
      email: 'alice@example.test',
      permalink: 'alice-anderson',
      createdAt: now,
      updatedAt: now,
    })
    const userB = await ctx.db.insert('users', {
      supabaseId: 'bbbbbbbb-2222-4222-8222-222222222222',
      name: 'Bob Brown',
      email: 'bob@example.test',
      permalink: 'bob-brown',
      createdAt: now,
      updatedAt: now,
    })
    const userC = await ctx.db.insert('users', {
      supabaseId: 'cccccccc-3333-4333-8333-333333333333',
      name: 'Carol Chen',
      email: 'carol@example.test',
      permalink: 'carol-chen',
      createdAt: now,
      updatedAt: now,
    })

    // Alice <-> Bob are accepted friends.
    await ctx.db.insert('friends', {
      user_id: 'aaaaaaaa-1111-4111-8111-111111111111',
      friend_id: 'bbbbbbbb-2222-4222-8222-222222222222',
      status: 'accepted',
      requested_at: new Date(now - 86400000).toISOString(),
      responded_at: new Date(now - 80000000).toISOString(),
      requested_by: 'aaaaaaaa-1111-4111-8111-111111111111',
      created_at: new Date(now - 86400000).toISOString(),
      updated_at: new Date(now - 80000000).toISOString(),
    })

    // Carol sent Alice a pending request.
    await ctx.db.insert('friends', {
      user_id: 'cccccccc-3333-4333-8333-333333333333',
      friend_id: 'aaaaaaaa-1111-4111-8111-111111111111',
      status: 'pending',
      requested_at: new Date(now - 3600000).toISOString(),
      responded_at: null,
      requested_by: 'cccccccc-3333-4333-8333-333333333333',
      created_at: new Date(now - 3600000).toISOString(),
      updated_at: new Date(now - 3600000).toISOString(),
    })

    const book1 = await ctx.db.insert('books', {
      supabaseId: 'book-1111',
      title: 'The Local Test Book',
      pageCount: 320,
      createdAt: now,
      updatedAt: now,
    })
    const author1 = await ctx.db.insert('authors', {
      supabaseId: 'author-1111',
      name: 'Test Author',
      createdAt: now,
      updatedAt: now,
    })
    await ctx.db.insert('book_authors', {
      bookId: 'book-1111',
      authorId: 'author-1111',
      createdAt: null,
      updatedAt: null,
    })

    // Alice completed book1, Bob is currently reading it.
    await ctx.db.insert('reading_progress', {
      userId: 'aaaaaaaa-1111-4111-8111-111111111111',
      bookId: 'book-1111',
      status: 'completed',
      progressPercent: 100,
      createdAt: now - 172800000,
      updatedAt: now - 86400000,
    })
    await ctx.db.insert('reading_progress', {
      userId: 'bbbbbbbb-2222-4222-8222-222222222222',
      bookId: 'book-1111',
      status: 'in_progress',
      progressPercent: 45,
      createdAt: now - 86400000,
      updatedAt: now - 3600000,
    })

    // Carol follows Alice.
    await ctx.db.insert('follows', {
      followerId: 'cccccccc-3333-4333-8333-333333333333',
      followingId: 'aaaaaaaa-1111-4111-8111-111111111111',
      createdAt: now - 7200000,
    })

    // Carol has an avatar image (she is the follower of Alice, so follower
    // lists should surface her photo).
    await ctx.db.insert('images', {
      id: 'img-carol-avatar',
      url: 'https://res.cloudinary.com/demo/image/upload/carol-avatar.webp',
      entity_id: 'cccccccc-3333-4333-8333-333333333333',
      entity_type_id: null,
      image_type: 'avatar',
      is_featured: false,
      metadata: {
        entity_id: 'cccccccc-3333-4333-8333-333333333333',
        entity_type: 'user',
        image_type: 'avatar',
      },
      created_at: new Date(now - 5000000).toISOString(),
    })

    // Alice also has an avatar.
    await ctx.db.insert('images', {
      id: 'img-alice-avatar',
      url: 'https://res.cloudinary.com/demo/image/upload/alice-avatar.webp',
      entity_id: 'aaaaaaaa-1111-4111-8111-111111111111',
      entity_type_id: null,
      image_type: 'avatar',
      is_featured: false,
      metadata: {
        entity_id: 'aaaaaaaa-1111-4111-8111-111111111111',
        entity_type: 'user',
        image_type: 'avatar',
      },
      created_at: new Date(now - 5000000).toISOString(),
    })

    // Privacy rows so visibility checks have data.
    await ctx.db.insert('user_privacy_settings', {
      id: 'privacy-alice',
      user_id: 'aaaaaaaa-1111-4111-8111-111111111111',
      allow_public_reading_profile: true,
      allow_friends_to_see_reading: true,
      allow_followers_to_see_reading: true,
      show_currently_reading_publicly: true,
      show_reading_history_publicly: true,
      show_reading_stats_publicly: true,
      show_reading_goals_publicly: true,
      default_privacy_level: 'public',
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    })

    return {
      users: [userA, userB, userC],
      books: [book1],
      authors: [author1],
      note: 'Seeded local dev data. Safe to re-run; duplicates expected.',
    }
  },
})