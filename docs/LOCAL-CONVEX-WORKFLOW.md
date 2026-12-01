# Local Convex Development Workflow

This document describes how to run the entire backend **on your machine** so that
day-to-day development and testing consume **zero** Convex cloud resources.

Production Convex is used for **deployment only**.

---

## Deployment topology

| Purpose | Backend | Convex URL | Cost |
| --- | --- | --- | --- |
| `npm run dev` (development) | Local, in-process backend | `http://127.0.0.1:3210` | none |
| `npm run build` / deploy | Cloud project `authors-info:authorsinfo:sleek-gerbil-105` | `https://sleek-gerbil-105.convex.cloud` | cloud |

The two deployments are completely isolated — different data, different function
builds. Nothing you do locally is visible in production and vice versa.

---

## How the environment files work

| File | Holds | Loaded when |
| --- | --- | --- |
| `.env.local` | `CONVEX_DEPLOYMENT=local:…`, local `NEXT_PUBLIC_CONVEX_URL`, `SUPABASE_OFFLINE=1` | always |
| `.env.production.local` | `NEXT_PUBLIC_CONVEX_URL` + `NEXT_PUBLIC_CONVEX_SITE_URL` for the cloud deployment | production build only |

Next.js loads `.env.production.local` *after* `.env.local`, so a production
build overrides the local URL with the cloud one. `npm run dev` never loads the
production file, so it keeps the local backend. No manual switching.

Both files are gitignored (`.env*` is in `.gitignore`). On Hostinger the two
production values are set as Node.js environment variables, which take
precedence over any file.

### Why `convex dev` owns `.env.local`

`npx convex dev` rewrites `.env.local` every time it starts, writing the local
`CONVEX_DEPLOYMENT` and both client URLs. Rather than fight it, `.env.local` *is*
the local-development file and production lives in `.env.production.local`. The
one thing never to add to `.env.local` manually is a cloud `CONVEX_DEPLOYMENT`,
because the CLI would then treat the cloud deployment as "dev".

---

## Daily loop

### 1. Start the local backend

```bash
npx convex dev
```

With `CONVEX_DEPLOYMENT=dev` (set in `.env.development.local`) this starts a
fully local backend on <http://127.0.0.1:3210> and watches `convex/` for
changes. No cloud deployment is touched.

Leave this running in its own terminal. A local backend holds port 3210, so only
one can run at a time.

### 2. Seed the local database

Local data lives in `.convex/local/` and is **not** persisted across a backend
restart — reseed after every restart.

```bash
npm run convex:reset      # clear + seed, one command
```

That script (`scripts/reset-local-convex.mjs`) exists because PowerShell strips
the quotes out of a JSON CLI argument, so
`npx convex run clear_dev:clearDevData '{"confirm":"DELETE_LOCAL_ONLY"}'` reaches
the CLI as `{confirm:DELETE_LOCAL_ONLY}` and fails to parse. The script passes
the arguments as an array to the CLI entry point directly, with no shell
involved.

It also refuses to run unless `CONVEX_DEPLOYMENT` starts with `local:`, so it
cannot be pointed at production by accident.

The seed inserts three users (Alice, Bob, Carol), an accepted friendship, a
pending friend request, a follow, a book with an author link, reading progress
and avatar images. The shapes mirror the real imported production data, so a
query that works locally will work in production.

### 3. Run the app

```bash
npm run dev        # http://localhost:3034
```

### 4. Verify the backend contract

```bash
npm run convex:verify
```

This drives 30 assertions through `ConvexHttpClient` against the local backend,
crossing friends, reading progress, followers, avatar resolution and the full
profile-page bundle:

```
PASS  getFriends(Alice) returns Bob as accepted friend
PASS  getFriends(Alice) count is 1
PASS  getPendingFriends(Alice) returns Carol
PASS  getSentFriendRequests(Carol) returns Alice
PASS  checkFriendship(Alice, Bob) is true
PASS  checkFriendship(Alice, Carol) is false (pending only)
PASS  getMutualFriendsCount(Alice, Bob) is 0
PASS  getUserStats(Alice) completedBooks is 1
PASS  getUserStats(Alice) totalFriends is 1
PASS  getUserStats(Alice) followersCount is 1
PASS  getUserFriends(Alice) includes Bob
PASS  getCurrentlyReadingBooksForUser(Bob, as owner) returns 1 book
PASS  ebook title resolved through books keyed by supabaseId
PASS  getUserBooks(Alice) returns 1 completed book
PASS  listFollowersRich(Alice) count is 1
PASS  listFollowersRich(Alice) resolves avatar_url from images
PASS  listFollowersRich(Alice) follower is Carol (display)
PASS  getProfilePageData resolves user by Supabase UUID
PASS  getProfilePageData reports isOwner for the owner
PASS  getProfilePageData booksRead is 1
PASS  getProfilePageData friendsCount is 1
PASS  getProfilePageData followersCount is 1
PASS  getProfilePageData returns the completed book with a title
PASS  getProfilePageData resolves the owner avatar from images
PASS  getProfilePageData resolves follower Carol with an avatar
PASS  getProfilePageData resolves user by permalink
PASS  getProfilePageData(Bob) includes his in-progress book
PASS  getProfilePageData hides reading for a non-friend viewer
PASS  getProfilePageData returns null for an unknown id
```

Run this after any change to `convex/queries/**`, `convex/mutations/**` or
`convex/shared/**`. It catches the class of bug where a query type-checks, runs
without error, and silently returns zero rows — which is exactly what the
`q.eq` mistake below did at 120 call sites.

### 5. Reset the local database

```bash
npm run convex:reset
```

`clear_dev` and `seed_dev` are `internalMutation`s: they can be invoked from the
CLI but not from a browser. A public seed mutation on production would let any
visitor insert rows; a public clear mutation would let them delete tables.

---

## Deploying to production

Production is deployed **only** when you intend to ship.

```bash
npx convex deploy          # push convex/ functions to sleek-gerbil-105
npm run build              # bakes NEXT_PUBLIC_CONVEX_URL (production) into the bundle
```

Before deploying, stop the local backend — `convex deploy` and a local backend on
port 3210 conflict.

Verify the function push landed:

```bash
npx convex run --prod queries.friends.getFriends '{"userId":"..."}'
```

---

## Gotchas that cost real time

### `q.eq('field', value)` silently matches nothing on `v.any()` tables

Most tables in `convex/schema.ts` are declared as `defineTable(v.any())` because
they are direct imports of the Supabase tables. On those tables the **string
form** of a filter compiles and runs but returns **zero rows** with no error.

```ts
// WRONG — returns 0 rows, throws nothing
q.eq('user_id', userId)

// RIGHT
q.eq(q.field('user_id'), userId)
```

Inside an index range this is reversed: `.withIndex('idx', q => q.eq('field', v))`
must use the **plain string**, because `IndexRangeBuilder` has no `.field()`
method and TS rejects it with `TS2339`.

This bug was present in ~120 places and made friends, reading progress, groups,
shelves and activity queries all appear empty. `scripts/verify-local-convex.mjs`
exists to catch a regression.

### Books have no `id` field

The imported `books` rows carry `_id` and `supabaseId` — never `id`. Any guard
written as `if (!book.id) return null` drops every book. Always key by
`supabaseId ?? id ?? _id`.

### Hyphens are invalid in Convex module filenames

Use underscores: `fetch_isbndb_book_details.ts`, not `fetch-isbndb-book-details.ts`.

### API paths include the folder

`api.queries.admin.getContentStats` — not `api.queries.getContentStats`.

### Local data does not survive a restart

`.convex/local/` is recreated empty when the backend restarts. Reseed, then
verify.

### `useAuthToken()` has three states

`undefined` = still loading, `null` = signed out, `string` = signed in. Treating
`undefined` as signed-out causes a redirect flash on every page load.

---

## Seed credentials

Local seed users are identified by the UUIDs in `convex/seed_dev.ts`:

| User | `supabaseId` | `permalink` |
| --- | --- | --- |
| Alice Anderson | `aaaaaaaa-1111-4111-8111-111111111111` | `alice-anderson` |
| Bob Brown | `bbbbbbbb-2222-4222-8222-222222222222` | `bob-brown` |
| Carol Chen | `cccccccc-3333-4333-8333-333333333333` | `carol-chen` |

The seed does **not** create auth accounts — it writes business-table rows
directly, which is enough to exercise queries and mutations. To sign in through
the UI locally, sign up once with Convex Auth; the account is local and is
discarded when the backend restarts.