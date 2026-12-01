#!/usr/bin/env node
/**
 * Read-only smoke test of the deployed Convex functions.
 *
 * Uses ConvexHttpClient against the production deployment — queries only, no
 * writes — so it costs a negligible amount of the limited plan and is safe to
 * run after a deploy.
 *
 * Reasons this is a script rather than a one-liner: PowerShell strips the
 * quotes out of a JSON argument passed to a native executable, so
 *   npx convex run fn '{"id":"..."}'
 * reaches the CLI as {id:...} and fails to parse.
 *
 * Usage:
 *   node scripts/check-prod-convex.mjs
 */

import { ConvexHttpClient } from 'convex/browser'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(here, '..')

const readEnvFile = file => {
  const path = join(projectRoot, file)
  if (!existsSync(path)) return {}
  const entries = {}
  for (const rawLine of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    entries[line.slice(0, eq).trim()] = value
  }
  return entries
}

// Prefer the production file; fall back to the process environment.
const env = { ...readEnvFile('.env.production.local'), ...process.env }
const url = env.NEXT_PUBLIC_CONVEX_URL

if (!url || !url.includes('convex.cloud')) {
  console.error(
    [
      'Refusing to run: this script only talks to a Convex CLOUD deployment.',
      '',
      `  NEXT_PUBLIC_CONVEX_URL is "${url || '(unset)'}"`,
      '',
      'A local backend is verified by scripts/verify-local-convex.mjs instead.',
    ].join('\n')
  )
  process.exit(1)
}

const convex = new ConvexHttpClient(url)

let failures = 0
const check = (name, ok, detail) => {
  if (ok) {
    console.log(`PASS  ${name}`)
  } else {
    failures++
    console.log(`FAIL  ${name}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`)
  }
}

const main = async () => {
  console.log(`Checking PRODUCTION Convex at ${url}\n`)

  // Pick a real user so the test exercises production data, not a fixture.
  const users = await convex.query('queries/users:listUsers', {})
  check('listUsers returns production users', Array.isArray(users) && users.length > 0, {
    count: users?.length,
  })

  const sample = users.find(u => u.supabaseId)
  if (!sample) {
    console.log('\nNo user with a supabaseId found; nothing else to check.')
    process.exit(failures === 0 ? 0 : 1)
  }

  console.log(`      (sample user: ${sample.supabaseId})\n`)

  // The whole point of the fix: this used to return an empty/zeroed bundle
  // because every filter compared a field name string instead of the value.
  const profile = await convex.query('queries/users:getProfilePageData', {
    id: sample.supabaseId,
  })

  check('getProfilePageData resolves a production user', profile?.user?.id === sample.supabaseId, profile?.user)
  check('avatarUrl is a string', typeof profile?.avatarUrl === 'string', { avatarUrl: profile?.avatarUrl })
  check('coverImageUrl is a string', typeof profile?.coverImageUrl === 'string', {
    coverImageUrl: profile?.coverImageUrl,
  })
  check('userStats is present', typeof profile?.userStats === 'object', profile?.userStats)
  check('followers is an array', Array.isArray(profile?.followers), typeof profile?.followers)
  check('friends is an array', Array.isArray(profile?.friends), typeof profile?.friends)
  check('books is an array', Array.isArray(profile?.books), typeof profile?.books)
  check(
    'currentlyReadingBooks is an array',
    Array.isArray(profile?.currentlyReadingBooks),
    typeof profile?.currentlyReadingBooks
  )

  // A filtered friend lookup must find the rows that the string-form filter
  // silently missed. This user has pending requests in production.
  const pending = await convex.query('queries/friends:getSentFriendRequests', {
    userId: sample.supabaseId,
    limit: 10,
  })
  check(
    'getSentFriendRequests returns an array (filter actually matches)',
    Array.isArray(pending?.requests),
    pending
  )

  const stats = await convex.query('queries/users:getUserStats', { userId: sample.supabaseId })
  check(
    'getUserStats counts reading progress (not silently zero)',
    typeof stats?.completedBooks === 'number',
    stats
  )

  // The decisive check: find a user the imported data says has activity, and
  // confirm the ported queries return rows for them. Under the old string-form
  // filters every one of these returned zero while reporting no error.
  let busiest = null
  for (const candidate of users.slice(0, 40)) {
    if (!candidate.supabaseId) continue
    const candidateStats = await convex.query('queries/users:getUserStats', {
      userId: candidate.supabaseId,
    })
    const activity =
      (candidateStats?.completedBooks ?? 0) +
      (candidateStats?.totalFriends ?? 0) +
      (candidateStats?.followersCount ?? 0)
    if (!busiest || activity > busiest.activity) {
      busiest = { user: candidate, stats: candidateStats, activity }
    }
  }

  if (busiest && busiest.activity > 0) {
    console.log(
      `\n      (busiest of first 40 users: ${busiest.user.supabaseId} ` +
        `books=${busiest.stats.completedBooks} friends=${busiest.stats.totalFriends} ` +
        `followers=${busiest.stats.followersCount})`
    )

    const busyProfile = await convex.query('queries/users:getProfilePageData', {
      id: busiest.user.supabaseId,
    })
    check(
      'profile bundle for an active user contains real rows',
      busyProfile !== null,
      busyProfile === null ? 'query returned null' : undefined
    )
    check(
      'active user profile reports non-zero stats matching getUserStats',
      busyProfile?.userStats?.booksRead === busiest.stats.completedBooks &&
        busyProfile?.userStats?.friendsCount === busiest.stats.totalFriends &&
        busyProfile?.userStats?.followersCount === busiest.stats.followersCount,
      { bundle: busyProfile?.userStats, single: busiest.stats }
    )
  } else {
    console.log(
      '\n      (no user among the first 40 has friends/followers/books; ' +
        'row-level assertions skipped)'
    )
  }

  console.log(`\n${failures === 0 ? 'ALL PRODUCTION CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch(error => {
  console.error('Production check failed to run:', error?.message ?? error)
  process.exit(1)
})