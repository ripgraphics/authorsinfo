/**
 * Local-only verification of the ported Convex functions.
 *
 * Talks to the LOCAL Convex backend (http://127.0.0.1:3210) — never production.
 * Requires `npx convex dev` to be running locally and `seed_dev:seed` to have
 * been executed once.
 *
 * Run: node scripts/verify-local-convex.mjs
 */
import { ConvexHttpClient } from 'convex/browser'
import { readFileSync } from 'node:fs'

const LOCAL_URL = process.env.LOCAL_CONVEX_URL || 'http://127.0.0.1:3210'

// Import the generated API from the compiled JS surface.
const convex = new ConvexHttpClient(LOCAL_URL)

const ALICE = 'aaaaaaaa-1111-4111-8111-111111111111'
const BOB = 'bbbbbbbb-2222-4222-8222-222222222222'
const CAROL = 'cccccccc-3333-4333-8333-333333333333'

let failures = 0
function check(name, condition, detail) {
  if (condition) {
    console.log(`PASS  ${name}`)
  } else {
    failures++
    console.log(`FAIL  ${name}${detail ? ` -> ${JSON.stringify(detail)}` : ''}`)
  }
}

async function main() {
  console.log(`Verifying against LOCAL Convex at ${LOCAL_URL}\n`)

  // --- friends ---
  const aliceFriends = await convex.query('queries/friends:getFriends', {
    userId: ALICE,
    limit: 10,
  })
  check(
    'getFriends(Alice) returns Bob as accepted friend',
    Array.isArray(aliceFriends.friends) &&
      aliceFriends.friends.some(f => f?.friend?.name === 'Bob Brown'),
    aliceFriends
  )
  check(
    'getFriends(Alice) count is 1',
    aliceFriends.count === 1,
    { count: aliceFriends.count }
  )

  const pending = await convex.query('queries/friends:getPendingFriends', {
    userId: ALICE,
    limit: 10,
  })
  check(
    'getPendingFriends(Alice) returns Carol',
    Array.isArray(pending.requests) && pending.requests.some(r => r?.name === 'Carol Chen'),
    pending
  )

  const sent = await convex.query('queries/friends:getSentFriendRequests', {
    userId: CAROL,
    limit: 10,
  })
  check(
    'getSentFriendRequests(Carol) returns Alice',
    Array.isArray(sent.requests) && sent.requests.some(r => r?.name === 'Alice Anderson'),
    sent
  )

  const friendship = await convex.query('queries/friends:checkFriendship', {
    userId1: ALICE,
    userId2: BOB,
  })
  check('checkFriendship(Alice, Bob) is true', friendship === true, friendship)

  const notFriends = await convex.query('queries/friends:checkFriendship', {
    userId1: ALICE,
    userId2: CAROL,
  })
  check('checkFriendship(Alice, Carol) is false (pending only)', notFriends === false, notFriends)

  const mutual = await convex.query('queries/friends:getMutualFriendsCount', {
    userId1: ALICE,
    userId2: BOB,
  })
  check('getMutualFriendsCount(Alice, Bob) is 0', mutual?.count === 0, mutual)

  // --- users ---
  const stats = await convex.query('queries/users:getUserStats', { userId: ALICE })
  check('getUserStats(Alice) completedBooks is 1', stats?.completedBooks === 1, stats)
  check('getUserStats(Alice) totalFriends is 1', stats?.totalFriends === 1, stats)
  check('getUserStats(Alice) followersCount is 1', stats?.followersCount === 1, stats)

  const userFriends = await convex.query('queries/users:getUserFriends', {
    userId: ALICE,
    limit: 10,
  })
  check(
    'getUserFriends(Alice) includes Bob',
    Array.isArray(userFriends.friends) && userFriends.friends.some(f => f?.name === 'Bob Brown'),
    userFriends
  )

  const currentlyReading = await convex.query(
    'queries/users:getCurrentlyReadingBooksForUser',
    { profileOwnerId: BOB, viewerId: BOB }
  )
  check(
    'getCurrentlyReadingBooksForUser(Bob, as owner) returns 1 book',
    Array.isArray(currentlyReading) && currentlyReading.length === 1,
    currentlyReading
  )
  check(
    'ebook title resolved through books keyed by supabaseId',
    currentlyReading[0]?.title === 'The Local Test Book',
    currentlyReading[0]
  )

  const userBooks = await convex.query('queries/users:getUserBooks', {
    userId: ALICE,
    limit: 10,
  })
  check(
    'getUserBooks(Alice) returns 1 completed book',
    Array.isArray(userBooks) && userBooks.length === 1,
    userBooks
  )

  // --- follows + avatar resolution ---
  const followersRich = await convex.query('queries/follows:listFollowersRich', {
    followingId: ALICE,
    page: 1,
    limit: 10,
  })
  check(
    'listFollowersRich(Alice) count is 1',
    followersRich?.count === 1,
    followersRich
  )
  check(
    'listFollowersRich(Alice) resolves avatar_url from images',
    followersRich?.followers?.[0]?.avatar_url?.includes('carol-avatar'),
    followersRich?.followers?.[0]
  )
  check(
    'listFollowersRich(Alice) follower is Carol (display)',
    followersRich?.followers?.[0]?.id === CAROL,
    followersRich?.followers?.[0]
  )

  // --- profile page bundle (queries/users:getProfilePageData) ---
  const profileAsOwner = await convex.query('queries/users:getProfilePageData', {
    id: ALICE,
    viewerId: ALICE,
  })
  check('getProfilePageData resolves user by Supabase UUID', profileAsOwner?.user?.id === ALICE, profileAsOwner?.user)
  check('getProfilePageData reports isOwner for the owner', profileAsOwner?.isOwner === true, {
    isOwner: profileAsOwner?.isOwner,
  })
  check('getProfilePageData booksRead is 1', profileAsOwner?.userStats?.booksRead === 1, {
    booksRead: profileAsOwner?.userStats?.booksRead,
  })
  check('getProfilePageData friendsCount is 1', profileAsOwner?.userStats?.friendsCount === 1, {
    friendsCount: profileAsOwner?.userStats?.friendsCount,
  })
  check('getProfilePageData followersCount is 1', profileAsOwner?.userStats?.followersCount === 1, {
    followersCount: profileAsOwner?.userStats?.followersCount,
  })
  check(
    'getProfilePageData returns the completed book with a title',
    profileAsOwner?.books?.length === 1 && profileAsOwner.books[0]?.title === 'The Local Test Book',
    profileAsOwner?.books
  )
  check(
    'getProfilePageData resolves the owner avatar from images',
    typeof profileAsOwner?.avatarUrl === 'string' && profileAsOwner.avatarUrl.includes('alice'),
    { avatarUrl: profileAsOwner?.avatarUrl }
  )
  check(
    'getProfilePageData resolves follower Carol with an avatar',
    profileAsOwner?.followers?.length === 1 &&
      profileAsOwner.followers[0]?.id === CAROL &&
      typeof profileAsOwner.followers[0]?.avatar_url === 'string',
    profileAsOwner?.followers
  )

  // Resolving by permalink must land on the same user.
  const byPermalink = await convex.query('queries/users:getProfilePageData', {
    id: 'alice-anderson',
    viewerId: ALICE,
  })
  check('getProfilePageData resolves user by permalink', byPermalink?.user?.id === ALICE, byPermalink?.user)

  // Bob's currently-reading shelf is visible to Bob.
  const bobProfile = await convex.query('queries/users:getProfilePageData', {
    id: BOB,
    viewerId: BOB,
  })
  check(
    'getProfilePageData(Bob) includes his in-progress book',
    bobProfile?.currentlyReadingBooks?.length === 1 &&
      bobProfile.currentlyReadingBooks[0]?.title === 'The Local Test Book',
    bobProfile?.currentlyReadingBooks
  )

  // A stranger with no privacy grant sees an empty shelf but still sees the user.
  const stranger = await convex.query('queries/users:getProfilePageData', {
    id: BOB,
    viewerId: 'dddddddd-4444-4444-8444-444444444444',
  })
  check(
    'getProfilePageData hides reading for a non-friend viewer',
    stranger?.currentlyReadingBooks?.length === 0,
    stranger?.currentlyReadingBooks
  )

  // Unknown ids must return null, not throw.
  const missing = await convex.query('queries/users:getProfilePageData', {
    id: 'does-not-exist',
    viewerId: ALICE,
  })
  check('getProfilePageData returns null for an unknown id', missing === null, missing)

  console.log(`\n${failures === 0 ? 'ALL LOCAL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch(err => {
  console.error('Verification crashed:', err)
  process.exit(1)
})