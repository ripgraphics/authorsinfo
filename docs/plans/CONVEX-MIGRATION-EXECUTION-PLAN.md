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
| 17 | Author list page shows actual avatars (listFollowersRich was hardcoded null) | IN PROGRESS | need to add avatar_url resolution using images table |
| 18 | Profile page app/profile/[id]/page.tsx ported to Convex | NOT STARTED | heavy lift — replaces ~350 lines of Supabase calls |
| 19 | App/api/friends/** routes ported to Convex | NOT STARTED | pending/:route.ts, list/route.ts, suggestions/route.ts, route.ts |
| 20 | Messaging API routes (direct, requests) degraded gracefully | NOT STARTED | all hit Supabase; need to disable or proxy |
| 21 | Hardcoded components made prop-driven (binding-type-select, format-type-select DONE; country-select TBD) | PARTIAL | see details below |
| 22 | Verify build/lint/test on local Convex dev | NOT STARTED | npx convex dev --typecheck=disable then tsc --noEmit |
| 23 | Push changes to main and trigger Hostinger rebuild | NOT STARTED | auto-deploy from git push |
| 24 | Smoke-test live site after deploy | NOT STARTED | verify profile redirect, book list avatars, friends count |

---

## TASK DETAILS

### Task 17 — Author list avatar resolution (IN PROGRESS)
File: `convex/queries/follows.ts` function `listFollowersRich`
Bug: line ~197 hardcodes `avatar_url: null` for every follower
Fix: batch-fetch avatar image URLs from `images` table where `metadata.entity_type === "user"` and `metadata.image_type === "avatar"` keyed by `metadata.entity_id`, then populate `avatar_url` per follower
Impact: author profile follower tabs now show real photos instead of placeholder initials

### Task 18 — Profile page port to Convex (NOT STARTED)
File: `app/profile/[id]/page.tsx` (~350 lines of Supabase calls)
Strategy:
- Replace `createServerComponentClientAsync()` call with Convex `fetchQuery(api.auth.getCurrentUser, {})` for viewer identity
- Replace `supabaseAdmin.from('users').select(...).eq('id', id).single()` with `fetchQuery(api.queries.users.getUser, { id })`
- Replace follower/friend fetching with Convex queries
- Keep error handling structure (notFound() on miss)
- Pass props down unchanged so client component works without modification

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
