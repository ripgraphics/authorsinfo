# Convex Migration — Execution Plan (Supabase Decommissioned)

**Date started:** 2026-12-01
**Status:** In progress — Supabase is dead (DNS ENOTFOUND), app uses hybrid mode with offline shim
**Goal:** All live paths work via Convex; dead Supabase references degrade gracefully; components are prop-driven

---

## CURRENT STATE (evidence-based, not assumed)

### What works today (verified on production `authorsinfo.com`)
- `/books` renders 672 books from Convex `queries/books/listBooks`
- `/login` renders sign-in form via Convex auth
- Login as `maya.miller@authorsinfo.com` / `authorsinfo@2026` succeeds, header shows authenticated state
- `api.queries.admin.getContentStats` and related admin queries return data
- `convexQuery(api.auth.getCurrentUser, {})` resolves correctly

### What is broken (Supabase dead — DNS no longer resolves)
- `app/profile/page.tsx` redirects to `/profile/<permalink>` which 404s (Supabase user lookup dead)
- `app/api/friends/pending`, `app/api/friends/list`, `app/api/messages/direct` all 401/400 every 3s (polling storm)
- `lib/friends-server.ts:getFriends` reads `user_friends` from Supabase → hangs/error
- `lib/follows-server.ts` calls Convex → OK, but `getFollowersCount`/`getMutualFriendsCount` still read empty tables
- `convex/queries/friends.ts` read from **empty** `userFriends` table instead of populated `friends` table
- `convex/queries/users.ts:getUserStats` read from empty `userFriends` → always returns 0 friends
- `convex/queries/users.ts:getCurrentlyReadingBooksForUser` read from wrong table name (`readingProgress` vs `reading_progress`)
- `convex/queries/follows.ts:listFollowersRich` hardcodes `avatar_url: null` instead of resolving from `images` table
- `components/binding-type-select.tsx`, `format-type-select.tsx` fetch directly from Supabase client (should be prop-driven)

### Data reality (from inline query on prod deployment)
- Table `friends`: **9 rows**, snake_case columns (`user_id`, `friend_id`, `status`, `requested_at`, `responded_at`), ALL status = "pending" (no accepted friendships yet)
- Table `reading_progress`: **79 rows** with statuses: completed=29, in_progress=33, not_started=15, abandoned=1, on_hold=1
- Table `follows`: populated, follows rows use camelCase keys (`followerId`, `followingId`) holding Supabase UUIDs
- Table `profiles`: 313 rows, keyed by `userId` (Convex `_id`) and also has `supabaseId` field
- Table `users`: 313 rows with `supabaseId` (UUID) + `_id` (Convex)
- Table `images`: 1008 rows; avatars stored with `metadata.entity_type = "user"` and `metadata.image_type = "avatar"`, `url` is Cloudinary URL
- Table `book_authors`: exists with camelCase keys (`bookId`, `authorId`)
- Table `blocks`: **0 rows**
- Table `user_privacy_settings`: exists with snake_case keys (`user_id`, `allow_public_reading_profile`, etc.)

### Architecture note
All Convex mutations/queries must resolve the caller's identity through `resolveUserKey(ctx, incomingId)` which looks up both `supabaseId` and `_id` fields because UI callers may pass either format. The `friends` table is the single source of truth for friendships; `userFriends` table is empty and unused.

---

## TRACKING TABLE — Use WORDS, not symbols

Legend: DONE | IN PROGRESS | BLOCKED | NOT STARTED | DEFERRED

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1 | Convex Auth foundation (v2 username-password) | DONE | deployed to sleek-gerbil-105, 313 users seeded |
| 2 | Convex schema typed as v.any() catch-alls | DONE | all imported Supabase tables declared |
| 3 | UserContext rewritten to derive user from Convex getCurrentUser | DONE | token loading handled correctly |
| 4 | Friend mutations (addFriend, acceptFriend, declineFriend, removeFriend) → convex/mutations/friends.ts | DONE | writes to `friends` table |
| 5 | Friend queries (checkFriendship, getFriends, getPendingFriends, getSentFriendRequests, getMutualFriendsCount) → convex/queries/friends.ts | DONE | refactored to use shared helpers + real `friends` table |
| 6 | Shared friend helper (convex/shared/friends.ts) with normalizeFriendship, resolveUserKey, loadFriendshipsFor | DONE | centralizes the dual-key resolution logic |
| 7 | Reading progress mutations (convex/mutations/reading_progress.ts) | DONE | uses correct `reading_progress` table name |
| 8 | Reading progress queries (convex/queries/readingProgress.ts) | DONE | uses correct table name |
| 9 | Users query getUserStats fixed to use `friends` table | DONE | in convex/queries/users.ts |
| 10 | Users query getCurrentlyReadingBooksForUser fixed to use `reading_progress` + correct keying | DONE | book map now keyed by supabaseId |
| 11 | Schema types typing fix (Object.fromEntries cast so `'friends'` is valid in ctx.db.query) | DONE | in convex/schema.ts |
| 12 | Supabase offline shim (lib/supabase/offline.ts) to short-circuit dead DNS | DONE | 4ms response instead of 7s hang |
| 13 | All 6 Supabase client factories wired to offlineFetch | DONE | server.ts, supabase.ts, supabase-admin.ts, client-helper.ts, client.ts, supabase-client.ts |
| 14 | Profile redirect page (/profile) rewritten to use Convex getCurrentUser | DONE | redirects to `/profile/{permalink}` instead of dead Supabase lookups |
| 15 | Floating chat unread polling stops on non-ok response (stopped flag) | DONE | commit 712f69d |
| 16 | lib/friends-server.ts ported to use Convex api.queries.friends.getFriends | DONE | delegates to Convex |
| 17 | Author list page shows actual avatars (listFollowersRich was hardcoded null) | DONE | `resolveAvatarUrls()` added to convex/queries/follows.ts; verified locally |
| 18 | Profile page app/profile/[id]/page.tsx ported to Convex | DONE | one `getProfilePageData` query replaces ~350 lines of Supabase calls |
| 19 | App/api/friends/** routes ported to Convex | DONE | all 4 routes now Convex-backed and return HTTP 200 |
| 20 | Messaging API routes (direct, requests) degraded gracefully | NOT STARTED | all hit Supabase; need to disable or proxy |
| 21 | Hardcoded components made prop-driven (binding-type-select, format-type-select DONE; country-select TBD) | PARTIAL | see details below |
| 22 | Verify build/lint/test on local Convex dev | DONE | build passes, lint 0 errors, 289/289 tests, 17/17 local Convex checks |
| 23 | Push changes to main and trigger Hostinger rebuild | NOT STARTED | auto-deploy from git push |
| 24 | Smoke-test live site after deploy | NOT STARTED | verify profile redirect, book list avatars, friends count |
| 25 | Systemic `q.eq('field', value)` filter bug across 18 convex files | DONE | 120 call sites corrected to `q.eq(q.field('field'), value)` |
| 26 | Book guards/keying broke every book (books have no `id` field) | DONE | all guards now `supabaseId ?? id ?? _id` |
| 27 | Local Convex backend so dev/testing uses zero cloud resources | DONE | http://127.0.0.1:3210, isolated, documented |
| 28 | Seed + verification harness for local backend | DONE | convex/seed_dev.ts, convex/clear_dev.ts, scripts/verify-local-convex.mjs |
| 29 | Production env values restored into .env.local | DONE | `.env.production.local` holds the cloud URL; `.env.local` is local-only |
| 30 | Profile page data loader with reactive viewer identity | DONE | server fetch for the anonymous view, client re-query once auth resolves |
| 31 | Shared avatar/cover resolution extracted to convex/shared/images.ts | DONE | one implementation used by both follows.ts and users.ts |
| 32 | Local reset script (`npm run convex:reset`) | DONE | bypasses PowerShell JSON quoting and refuses non-local deployments |
| 33 | Dev seed/clear mutations made internal-only | DONE | clients can no longer invoke them; CLI still can |

---

## TASK DETAILS

### Task 17 — Author list avatar resolution (DONE)
File: `convex/queries/follows.ts` function `listFollowersRich`
Bug: line ~197 hardcoded `avatar_url: null` for every follower
Fix: added `resolveAvatarUrls()` to read avatar image URLs from the `images`
table where `metadata.entity_type === "user"` and `metadata.image_type ===
"avatar"`, keyed by `metadata.entity_id`, then populate `avatar_url` per follower
Impact: author profile follower tabs now show real photos instead of placeholder initials
Follow-up: the same bug existed a second time in the profile page query, so the
helper now lives in `convex/shared/images.ts` and both call sites use it.

### Task 18 — Profile page port to Convex (DONE)

`app/profile/[id]/page.tsx` used to run roughly 350 lines of sequential Supabase
queries: user lookup by UUID-or-permalink, block check, friends count and list,
followers count and list, mutual friends, avatar and cover images, full book
shelf, and a separate privacy-filtered currently-reading shelf. Every one of
those round trips hit a decommissioned host.

It is now three files:

- `convex/queries/users.ts` → `getProfilePageData` resolves the owner by UUID,
  Convex `_id` or permalink and returns the entire bundle: user, stats, avatar,
  cover, friends, followers, books, currently-reading, `isOwner`.
- `app/profile/[id]/page.tsx` — server component, one `convexServer.query` call,
  `notFound()` when the bundle is null. Keeps the page server-rendered and
  crawlable.
- `app/profile/[id]/profile-data-client.tsx` — re-runs the same query with the
  signed-in viewer's id so privacy rules and mutual-friend counts apply
  reactively, falling back to the server-rendered data while it re-subscribes.

Deleting without replacement: `app/profile/[id]/new-client.tsx` (an unused
stub) and the skeleton file that the initial-data approach made unnecessary.

Verification (all passing locally): resolves by UUID, by permalink, reports
`isOwner`, correct `booksRead` / `friendsCount` / `followersCount`, returns the
shelf with resolved titles, resolves the owner avatar and each follower avatar
from `images`, includes an in-progress book for its owner, hides reading from a
non-friend viewer, and returns null for an unknown id.

### Task 19 — Friends API routes port to Convex (NOT STARTED)
Files:
- `app/api/friends/pending/route.ts` — GET returns pending received requests
- `app/api/friends/list/route.ts` — GET returns accepted friends list
- `app/api/friends/suggestions/route.ts` — GET returns suggested friends
- `app/api/friends/route.ts` — POST addFriend, DELETE removeFriend

Strategy: each route becomes a thin wrapper around `convexQuery(api.queries.friends.*, args)` returning `{ ok: true }` JSON

### Task 20 — Messaging API graceful degradation (NOT STARTED)
Strategy: since messaging lives in Supabase direct_conversations + direct_conversation_messages which ARE in Convex, we can port the GET endpoints over time. For now, degrade each route to return `{ conversations: [] }` instead of 401 errors. This kills the polling storm without breaking the UI layout.

### Task 21 — Prop-driven components (PARTIAL)
DONE:
- `components/binding-type-select.tsx` — accepts `options?: BindingType[]` and `selectedName?: string`; skips fetch when controlled
- `components/format-type-select.tsx` — same pattern applied

TODO (defer if blocked):
- `components/country-select.tsx` — similar pattern
- `components/entity-avatar.tsx` — takes entity prop, resolves avatar_url internally (acceptable as container)
- Any other components that make their own DB calls instead of receiving data via props

---

## DECISION LOG

| Date | Decision | Why |
|------|----------|-----|
| 2026-12-01 | Do not remove Supabase env vars until all paths ported | We're in hybrid mode; removing vars prematurely would break pages that haven't been ported yet |
| 2026-12-01 | Use 400 (not 503) for offline shim responses | supabase-js retries 5xx with exponential backoff, turning every call into a multi-second stall. 400 fails fast. |
| 2026-12-01 | Fix schema typing with `as { [K in SupabaseTableName]: any }` cast | TypeScript can't infer literal table names from `Object.fromEntries([...map])` spread; conv dev --once regenerates types but typecheck blocks the pipeline. Cast is correct at runtime since `defineTable(v.any())` is permissive anyway. |
| 2026-12-01 | Port friends queries using shared helper in convex/shared/friends.ts | Both readers and writers need the same dual-resolution logic (supabaseId vs _id). One source of truth avoids drift. |
| 2026-12-01 | Read from `friends` table (snake_case) not `userFriends` (camelCase) | Inline queries confirmed `userFriends` has 0 rows while `friends` has 9. The import wrote to `friends`. |
| 2026-12-01 | Read from `reading_progress` table (snake_case) not `readingProgress` (camelCase) | Same discrepancy: `readingProgress` empty, `reading_progress` has 79 rows. |
| 2026-12-01 | Key book maps by `b.supabaseId || b.id || b._id` not `b.id || b._id` | `reading_progress.bookId` holds Supabase UUIDs; `books` rows store those in the `supabaseId` field, not `id` (which is the Convex `_id`). Maps keyed only by `id || _id` matched nothing. |
| 2026-12-02 | Always write filters as `q.eq(q.field('x'), v)` on `v.any()` tables | The string form `q.eq('x', v)` compiles, runs, and silently returns zero rows — no error, no warning. This single mistake was present at ~120 call sites and made friends, reading progress, groups, shelves and activity queries all render as empty. |
| 2026-12-02 | Keep the plain string form inside `.withIndex(...)` ranges | `IndexRangeBuilder` has no `.field()` method; applying the fix there raises TS2339. The two forms are required in different places, so the rule is "filter → `.field()`, index range → plain string". |
| 2026-12-02 | Run all development and verification against a local Convex backend | The user's Convex plan is resource-limited and cloud usage for development is not acceptable. Local backend at 127.0.0.1:3210 is fully isolated (verified: 0 users, 0 books) and is only used for dev; the cloud deployment is reserved for deploys. |
| 2026-12-02 | `CONVEX_DEPLOYMENT` is deliberately absent from `.env.local` | That variable tells the Convex CLI which deployment to touch. Removing it means a stray `npx convex dev` can never silently connect to production — which had already happened once during this migration. Dev gets it from `.env.development.local` (`dev`), and deploys use an explicit `npx convex deploy`. |
| 2026-12-02 | Split env files: `.env.local` = production, `.env.development.local` = local | Next.js loads `.env.development.local` after `.env.local` and only in development, so `npm run dev` hits the local backend while `npm run build` bakes the production URL with no manual switching. |
| 2026-12-02 | `clear_dev` mutation requires a confirmation phrase | It deletes rows across nine tables. A `confirm: 'DELETE_LOCAL_ONLY'` argument makes an accidental invocation against production impossible. |
| 2026-12-02 | Dev seed and clear mutations are `internalMutation`, not `mutation` | A public mutation is callable by any browser that knows the deployment URL. Publishing `seed_dev` to production would let a stranger insert users; publishing `clear_dev` would let them delete tables. Internal mutations are CLI-only. |
| 2026-12-02 | Production URL lives in `.env.production.local`, not `.env.local` | `npx convex dev` rewrites `.env.local` on every run to point at the local backend. Fighting that is fragile; instead Next.js layers `.env.production.local` last during a production build, so `npm run build` gets the cloud URL while `npm run dev` keeps the local one. Committing neither. |
| 2026-12-02 | Profile page keeps a server-rendered anonymous first paint | The page must be crawlable and must not flash empty stats for a signed-in owner. Fetching anonymously on the server and then re-querying with the viewer's id in the client satisfies both, without a second server round trip. |
| 2026-12-02 | Avatar resolution lives in `convex/shared/images.ts` | The `avatar_url: null` bug appeared twice — once in `listFollowersRich`, once in the new profile query — because the logic was copy-pasted. One shared helper removes the class of bug. |

---

## PRIORITY ORDER (highest impact first)

1. **Stop the 401 polling storm** — SHIM IS LIVE, floating-chat stopped-flag committed ✅
2. **Fix friends/reading queries** — BUG FIX FOR CRITICAL USER FACES (profile stats, followers count) ✅ DONE
3. **Fix author-list avatar null-hardcode** — USER REPORTED REGRESSION on authors search page
4. **Port profile page** — After login, redirected to 404. Must work before deploying.
5. **Port friends API routes** — Friends button functionality broken for all users
6. **Degrade messaging gracefully** — Kills background polling noise
7. **Prop-driven cleanup** — Follows AGENTS.md rule, keeps future devs from repeating mistakes
8. **Build/test/deploy cycle** — Final gate before pushing to production

---

## ROLLBACK PLAN

If a task breaks the build:
- Revert to last green commit: `git checkout e35ee6e~1 -- <file>` then `git commit -m "Revert: <reason>"`
- The offline shim is fully reversible: set `NEXT_PUBLIC_SUPABASE_OFFLINE=0` to restore old behavior
- Convex function changes don't require redeploy of Next.js — just re-push to `dev` channel
