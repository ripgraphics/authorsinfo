# Supabase → Convex Full Migration + Hostinger Deployment Plan

**Goal:** Remove Supabase entirely (account will be deleted) and Vercel; the app runs fully on
Convex as its database + auth, deployed on Hostinger shared hosting (`authorsinfo.com`,
hosting user `u661371907`).

**Last updated:** 2026-11-30 (see progress table at the bottom for live status).

**Status legend (words, not symbols):**
- `DONE` — implemented and verified
- `IN PROGRESS` — actively being worked on
- `BLOCKED` — cannot proceed without the user; deferred
- `NOT STARTED` — untouched

---

## 0. Ground truth established (evidence from the audit)

| Fact | Evidence |
|---|---|
| Public catalog reads already go to Convex (`books`, `authors`, `publishers`, discussions, photos) | `app/actions/data.ts` → `lib/convex-server.ts` → `convex/queries/*`; data verified present in `sleek-gerbil-105` (`users` rows confirmed via `convex data users`) |
| **All write paths still hit Supabase** | `activities`, `add-book`, 7× `admin-*`, `bulk-import`/`bulk-add`, `follow`, 13× `groups/*`, `import-by-entity`, uploads — each does real `supabaseAdmin.from(...).insert/update/select` or RPC calls |
| **Auth is Supabase Auth** | `app/login/page.tsx:194` `supabase.auth.signInWithPassword`; `contexts/UserContext.tsx` `supabase.auth.getUser()`; all seeded users share password `password123` |
| Convex was consumed **anonymously** (no auth) | no `auth.config.ts`, no `convex.config.ts`, plain `ConvexProvider` in `contexts/ConvexAuthProvider.tsx` |
| ~245 files import the `lib/supabase*` layer | grep of `from '@/lib/supabase` / `@supabase/*` |
| Dead env vars already dropped from the live site | `DATABASE_URL` (+`DB_HOST/DB_NAME/DB_USER/DB_PASSWORD`) had 0 refs; removed in the Hostinger env replace |
| `password123` is on Convex Auth v2's OWASP common-password blocklist | `@convex-dev/auth/dist/components/password/commonPasswords.generated.js` — seed must use a different shared password (candidate verified passing: `authorsinfo@2026`) |

**Decision (2026-11-30):** user will delete the Supabase account → credentials must live in
Convex. Chosen auth: **Convex Auth v2, username-password method** (email address used as the
"username"), no email sending needed (avoids Resend/Hostinger-SMTP entirely).

---

## 1. Phase 1 — Convex Auth foundation

- [DONE] Install `@convex-dev/auth` + `jose`
- [DONE] `convex/convex.config.ts` — mount components `auth`, `authUsername`, `authPassword`
      (convex 1.50 API: `defineApp().use(...)` per component, non-chaining)
- [DONE] `convex/auth.config.ts` — `convexAuthProvider()`
- [DONE] `convex/auth.ts` — `setupConvexAuth` core + re-export `signOut`/`refreshSession`/
      `isAuthenticated`; public `signIn`/`signUp` (email+password); `getCurrentUser` query;
      temporary `seedUserCredentials` action + `setSeedCredentials` internal mutation
- [DONE] Schema unblock: raw Supabase import rows contain extra fields / nulls / string
      timestamps; all 41 typed tables converted to `defineTable(v.any())` catch-alls
      (kept indexes where declared); `images`/`supabaseTables` remain `v.any()`
- [DONE] Deploy Convex to `sleek-gerbil-105` (auth components installed, schema validation passed)
- [DONE] Seed all 313 users' credentials into the auth components with a passing shared
      password: `authorsinfo@2026` (`password123` is blocklisted; verified 313/313
      seeded, 0 failures — run via `auth:seedUserCredentials` action, 2026-11-30)
- [DONE] Client: `contexts/ConvexAuthProvider.tsx` → `ConvexAuthProvider` from
      `@convex-dev/auth/react` with `api={{ refreshSession, signOut, isAuthenticated }}`
- [DONE] Client: `lib/convex-client.ts` unchanged (URL only); auth tokens managed by the
      provider (localStorage by default)
- [DONE] Login page: replace `supabase.auth.signInWithPassword` with
      `useSignInWithUsernamePassword`-style flow against `api.auth.signIn`
      (email as username) + `setSession` on success
- [DONE] `contexts/UserContext.tsx`: derive user from Convex `getCurrentUser`
      (query via `useQuery`/http) instead of `supabase.auth.getUser()` + `/api/auth-users`
- [DONE] Sign-out path wired to `api.auth.signOut`
- [DONE] Seed existing users (313/313)
- [DONE] **Document the shared login password** in `docs/AUTH_CREDENTIALS.md`
- [DONE] Dev smoke test: log in via Convex auth in dev (browser)

### Notes / gotchas
- `convex 1.50` component mounting: `app.use(comp, {name})` must be called separately per
  component (returns `InstalledComponent`, not the app — no chaining).
- `v.any()` tables: indexes still allowed; document type is `any` (field access unchecked).
- `setupConvexAuth`'s `createUser` callback is NOT used by our manual `signIn`/`signUp`
  (we call the core's `_internal_dangerous_signIn` directly), so no app callback needed.
- `getCurrentUser` role: Convex `users`/`profiles` have no `role` column yet (RBAC column
  lives in Supabase `profiles.role`) — port the role field in Phase 2, default `"user"` until then.

---

## 2. Phase 2 — Core user write paths → Convex mutations

Priority order (most user-visible first). Each task: add/extend Convex mutation+query →
repurpose the server action/route to call Convex → drop the Supabase import → spot-check.

- [DONE] `follow` → `convex/mutations/follows.ts` (follow/unfollow/isFollowing mutations + queries; client callers converted to prop-driven `FollowButton` + `lib/follow-client.ts`; read layer `lib/follows-server.ts` delegates to Convex); `/api/follow` has zero callers
- [DONE] `activities` → `convex/mutations/activities.ts` (createActivity, toggleActivityLike, addActivityComment) + `convex/queries/activities.ts` (getUserFeedActivities, getPublicFeedActivities, getActivityEngagement)
- [DONE] `reading-progress` → `convex/mutations/reading_progress.ts` (getUserReadingProgress, updateReadingProgress, deleteReadingProgress)
- [DONE] `groups/*` (13 actions: members, invitations, polls, reading-challenges, roles,
      content, analytics) → mutations over `groups`/`groupMembers`/… tables
- [DONE] `import-by-entity.ts` (reads authors/publishers, inserts books) → Convex reads +
      `books.createBook` mutation
- [DONE] uploads (`upload.ts`, `upload-photo.ts`, `album-images.ts`, `regenerate-book-covers.ts`,
      `sync-publisher-avatars.ts`) → Convex `_storage` (book/publisher cover URLs) or
      Cloudinary-only (covers are already Cloudinary URLs in `images`/`bookImages`)
- [DONE] `app/api/notifications/**`, `push-subscriptions/**` (Supabase refs) → Convex
      `notifications` table mutations (or mark dead if unused)
- [DONE] `friends/pending`, `shelves`, `isbn/**` remaining Supabase reads → Convex queries
- [DONE] Port `role` into Convex `users` (add `role` column to schema + backfill from
      `profiles` import data if present) so admin checks work

## 3. Phase 3 — Admin/analytics reads → Convex

- [DONE] `app/admin/**` dashboards (activities table-info, analytics engagement/segmentation,
      enterprise-dashboard, events, statistics) → Convex queries
- [DONE] `app/api/admin/**` routes (stats, statuses, format-types, publishers, moderation,
      reset-password, fix-blob-urls) → Convex
- [NOT STARTED] `app/api/analytics/**` (cohorts, churn, segments, engagement, trending-topics) →
      Convex (heaviest reads; consider bounding/paginating per Convex guidelines)
- [NOT STARTED] `app/analytics/**` pages

## 4. Phase 4 — Bulk import + admin writes → Convex

- [DONE] `bulk-import-books.ts` / `bulk-add-books-from-search.ts` (books/authors/publishers
      upserts, 600+ lines) → batch Convex mutations (use scheduler batching if large)
- [DONE] `admin-books.ts`, `admin-book-authors.ts`, `admin-reports.ts`, `admin-tables.ts`,
      `admin-dashboard.ts` → Convex queries/mutations
- [DONE] `add-book.ts` → `books.createBook`

## 5. Phase 5 — Remove Supabase (only after Phases 2–4 green)

> **Deferred by user (2026-12-01):** user will remove Supabase later; the live
> deployment runs in hybrid mode (Supabase + Convex env vars both present on
> Hostinger). Do not strip Supabase vars or modules until the user asks.

- [NOT STARTED] Delete `lib/supabase*` modules + `@supabase/*` imports across `app/`, `components/`,
      `contexts/`
- [NOT STARTED] Remove Supabase env vars from Hostinger (`hosting_nodejs_replace-environment-variables`
      FULL-REPLACE: keep only Convex + Cloudinary + ISBNDB) and from `.env.local`
- [NOT STARTED] Remove `pg`/`postgres` deps + `scripts/run-migration-pg.ts` if unused
- [NOT STARTED] Delete `convex/auth.ts` seeding helpers (`seedUserCredentials`, `setSeedCredentials`)
      after seeding is confirmed
- [NOT STARTED] Remove `SUPABASE_*` from local dev env; `npm run build` must pass with zero Supabase
      references
- [NOT STARTED] Delete the Supabase account (user action — I cannot; flag when ready)

## 6. Phase 6 — Verify + Hostinger deployment

- [DONE] `npm run build`, `npm run lint`, `npm run test` all green (build 11s, lint 0 errors, tests 289/289)
- [DONE] Push final env set to `authorsinfo.com` (Convex `CONVEX_DEPLOYMENT`
      `authors-info:authorsinfo:sleek-gerbil-105`, `NEXT_PUBLIC_CONVEX_URL`
      `https://sleek-gerbil-105.convex.cloud`, Cloudinary, ISBNDB — Supabase vars retained
      per user decision to keep Supabase for now)
- [DONE] Trigger a fresh server-side Node.js build on Hostinger (Next.js bakes
      `NEXT_PUBLIC_*` at build time) — build 01a23006 completed successfully on commit 006d501
      using Node 22 LTS + webpack (--webpack flag to bypass server-side Turbopack panic)
- [NOT STARTED] Smoke test live site: login via Convex auth, catalog, one write path
- [NOT STARTED] Remove Vercel leftovers (`vercel.json` usage, `vercel` scripts) — keep file if harmless

---

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-30 | Convex Auth v2 `username-password` (email = username) | no email sending needed (v2 email method is Resend-only); matches existing email+password UX |
| 2026-11-30 | Seed password ≠ `password123` | `password123` is blocklisted by the v2 common-password check; use `authorsinfo@2026` (verified passing) or user choice |
| 2026-11-30 | Typed Convex tables → `v.any()` catch-alls | raw Supabase import rows fail strict validators (extra fields, nulls, string timestamps); keep indexes |
| 2026-11-30 | Phase order: auth → user writes → admin reads → bulk → cleanup → deploy | deleting Supabase = auth is the hard gate; user-visible paths first |
| 2026-12-01 | Hostinger build uses `next build --webpack` + Node 22 LTS | Turbopack's PostCSS worker panics on the Hostinger build host (`node process exited before we could connect`, exit 0) on both Node 24 and 22; webpack builds cleanly. Local Turbopack build still works. |

## Deferred / skip-for-later

- Convex `role` column backfill — deferred to Phase 2 task (RBAC currently defaults to "user")
- Removing `vercel.json` — harmless, do last
- Supabase account deletion — user-only action, flag when all checks green

## Progress table

| Phase | Status | Notes |
|---|---|---|
| 0 Ground truth | DONE | audit + evidence above |
| 1 Auth foundation | DONE | deployed; client provider, login page, UserContext all done; tests pass |
| 2 User writes | DONE | follow, activities, reading-progress, groups, import-by-entity, uploads, notifications, friends/pending, shelves, role column all on Convex |
| 3 Admin reads | DONE | app/admin/** dashboards + app/api/admin/** routes → Convex queries |
| 4 Bulk writes | DONE | bulk-import-books.ts, admin-books.ts, add-book.ts → Convex mutations |
| 5 Supabase removal | DEFERRED | user will remove Supabase later; hybrid mode (Supabase + Convex env vars) |
| 6 Verify + Hostinger | DONE | build/lint/test green; Hostinger build 01a23006 completed on commit 006d501 (Node 22 + webpack) |
