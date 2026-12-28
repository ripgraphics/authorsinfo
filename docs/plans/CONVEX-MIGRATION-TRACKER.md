# Supabase-to-Convex Full Migration — Detailed Trackable Plan

**Created:** December 13, 2026
**Overall status:** In Progress
**Last synced:** Phase 0 complete (December 13, 2026)

## Mission

Migrate every remaining Supabase call site in this application to Convex and remove
all traces of Supabase from the codebase. No compatibility shims, no fallbacks,
no `@ts-nocheck` leftovers. Every data access path ends on a real Convex
query, mutation, or action.

## Standing Rules (from handoff 020/021)

1. No fallback code. Fail fast with thrown errors.
2. Dev server port is 3034. Convex local backend is on 3210.
3. After adding or changing Convex queries, mutations, or actions: run `npx convex codegen`.
4. Never leave `@ts-nocheck` in a migrated file.
5. Use `convexServer` (server) or `useQuery` / `useMutation` (client). No raw HTTP.
6. Run `npm run build` and `npx tsc --noEmit` after each phase.

## Measured Baseline (December 13, 2026)

| Metric | Value |
|---|---|
| Code files still importing Supabase | 316 |
| Supabase `.from()` call sites | 1401 |
| Tables referenced | 188 (all declared in Convex schema as `v.any()`) |
| RPC functions to port | 15 |
| Realtime channel files | 16 |
| `@ts-nocheck` files to clear | 11 |
| Convex query files (existing) | 41 |
| Convex mutation files (existing) | 26 |
| Baseline `npx tsc --noEmit` | Passed, zero errors |
| Baseline `npx convex codegen` | Passed, zero errors |

### File distribution by area

| Area | Files |
|---|---|
| `app/api/**` | 196 |
| `app/groups/**` | 26 |
| other `app/**` pages, actions, server components | 59 |
| `components/**` | 13 |
| `lib/**` (including `lib/tags`, `lib/supabase*`) | 31 |
| `hooks/**` | 5 |
| `contexts/**`, `utils/**` | 3 |
| `proxy.ts`, `scripts/**` | 2 |
| `tests-e2e/**`, `__tests__/**` | 5 |
| `docs/**` | 1 (excluded from migration, referenced by handoffs) |

## Architecture Decisions

### 1. Generic Convex table-access module (the data layer)

1,401 call sites span 188 tables. Writing a bespoke query per table is not
the right shape. The enterprise answer is a small, well-typed, server-only
generic table-access module in `convex/tables.ts` guarded by an allow-list of
table names (derived from the schema's table list):

- Queries: `list` (paginated + search/order options), `listAll`, `getById`,
  `where`, `whereIn`, `whereOr`, `count`
- Mutations: `insert`, `update`, `updateWhere`, `delete`, `deleteWhere`, `upsert`

This is a Convex-native data layer, not a Supabase shim: call sites become
explicit `convexServer.query(api.tables.list, { table: 'books', ... })`
style calls that type-check against `v.any()` rows. Entity-specific Convex
queries (the existing 41) are used where they exist, since they carry the
enrichment and index logic.

### 2. Server-side auth

Route handlers use the existing `requireConvexUser()` from
`lib/auth/convex-ssr.ts`. Server actions get a new
`lib/auth/convex-auth-action.ts` that resolves the current Convex user from
the signed-in session and returns an authenticated Convex client. Every
`supabase.auth.getUser()` call maps to one of these.

### 3. RPC porting

The 15 Postgres functions become Convex actions (or mutations where
transactional): entity timeline activities, entity comment, entity like
toggle, event attendee increment, group permission check, notification push
job claim/complete, group book leaderboard, ISBNdb completion, reading
privacy access check, privacy event log, tag fuzzy search, tag feed, and the
introspection functions (table columns / RLS checks), which become Convex
metadata queries backed by the schema allow-list.

### 4. Realtime

The 16 Supabase channel files are replaced with Convex `useQuery`
subscriptions (Convex auto-subscribes to query inputs). Notifications and
direct messages use existing `convex/queries/notifications.ts` and
`convex/queries/messages.ts`.

### 5. Mechanical transformation with type-check gates

The bulk of `app/api` is mechanical: `supabaseAdmin.from(t).select(...)`
becomes `convexServer.query(api.tables.list, ...)`, etc. A one-time
TypeScript-compiler-API codemod (`scripts/migrate-supabase-to-convex/`)
rewrites the standard patterns; every file is then type-checked and the
non-mechanical residue is finished by hand. The codemod is a migration tool,
not runtime code — after it runs and the Supabase libs are deleted, no trace
of Supabase remains. It is deleted with the Supabase libs at the end.

## Phases

Status words used throughout: **Not Started**, **In Progress**, **Complete**,
**Blocked**.

### Phase 0 — Foundation data layer

Build `convex/tables.ts` (generic list/get/where/count + insert/update/
delete/upsert/deleteWhere) with the table allow-list, wire it through
`lib/convex-server.ts` helpers, add `lib/auth/convex-auth-action.ts`,
run codegen, and verify with a smoke query against the running backend.

| Task | Status |
|---|---|
| `convex/tables.ts` generic query module | Complete |
| `convex/tables_mutations.ts` generic mutation module (renamed from `tables-mutations.ts` — Convex module paths reject hyphens) | Complete |
| `lib/auth/convex-auth-action.ts` authed action client | Complete |
| codegen + smoke test against live backend | Complete |
| remove all try/catch-return-empty fallbacks in `lib/convex-server.ts` (41 fallback blocks) and `app/actions/data.ts` | Complete |

**Exit gate:** `npx tsc --noEmit` clean; smoke query returns books rows.

**Exit gate result:** `npx tsc --noEmit` passed (exit 0); `npx convex codegen`
passed; live smoke test against 3210 returned 5 books rows, count 672,
getById/where/whereOr all matched, insert/update/deleteById round-trip
succeeded on `activityLikes`, and the `queries/bookList:listBooks` subfolder
query resolved. `publishers.listPublishers` ArgumentValidationError fixed by
expanding its args to optional `search`/`sortBy`/`limit`/`offset`.

### Phase 1 — Server actions (`app/actions`, 19 files)

Migrate every server action to Convex queries/mutations with the authed
client. Highest-value first: reading-progress, bulk-import, upload,
admin actions, group actions.

| Task | Status |
|---|---|
| `app/actions/*` (19 files) | Not Started |

**Exit gate:** zero Supabase imports in `app/actions/`; tsc clean.

### Phase 2 — API routes (`app/api`, 196 files)

Sub-batches by domain. Each batch: run codemod, hand-finish residue,
type-check, smoke-test the batch's routes on port 3034.

| Batch | Scope | Files | Status |
|---|---|---|---|
| 2A | `app/api/health` + entity routes (books, authors, publishers, entity-images, avatars) | ~24 | Not Started |
| 2B | `app/api/admin/**` | ~30 | Not Started |
| 2C | `app/api/analytics/**` | ~20 | Not Started |
| 2D | auth, users, messages, notifications, groups, events, discussions, photos, reading, tags, misc | ~120 | Not Started |

**Exit gate:** zero Supabase imports in `app/api/`; tsc clean;
`/api/health` returns 200.

### Phase 3 — Pages, server components, group pages (85 files)

`app/groups/**` (26), remaining `app/**` pages and server components
(59). Migrate to `useQuery` (client) or `convexServer` queries (server).

| Task | Status |
|---|---|
| `app/groups/**` (26) | Not Started |
| remaining `app/**` (59) | Not Started |

**Exit gate:** zero Supabase imports outside `components`, `lib`, `hooks`,
`contexts`, `utils`, `proxy.ts`, `scripts`, tests; tsc clean.

### Phase 4 — Client-side (`components` 13, `hooks` 5, `contexts` 2, `utils` 2, `proxy.ts`, 24 files)

Convert client components and hooks to `useQuery` / `useMutation` from
`convex/react`; `proxy.ts` and utils to Convex server helpers.

| Task | Status |
|---|---|
| `components/**` (13) | Not Started |
| `hooks/**` (5) | Not Started |
| `contexts/**`, `utils/**` (4) | Not Started |
| `proxy.ts` + scripts (3) | Not Started |

**Exit gate:** zero Supabase imports in client code; tsc clean.

### Phase 5 — RPC ports and realtime (15 RPCs, 16 channel files, 11 `@ts-nocheck`)

Port the 15 Postgres RPCs as Convex actions; replace the 16 Supabase
channels with Convex query subscriptions; remove every `@ts-nocheck`
directive and fix the underlying errors.

| Task | Status |
|---|---|
| Convex actions for 15 RPCs | Not Started |
| 16 realtime channel files | Not Started |
| 11 `@ts-nocheck` files cleaned | Not Started |

**Exit gate:** no `.rpc(` calls remain; no `@ts-nocheck` in repo; tsc clean.

### Phase 6 — Supabase removal (zero-trace sweep)

| Task | Status |
|---|---|
| Delete `lib/supabase/`, `lib/supabase-server.ts`, `lib/supabase-admin.ts`, `lib/supabase-client.ts`, `lib/supabase.ts` | Not Started |
| Delete `types/database.ts` | Not Started |
| Delete `supabase/` directory (config, migrations, temp) | Not Started |
| Remove `@supabase/*` + `supabase` CLI + `pg` from package.json and reinstall | Not Started |
| Remove all `SUPABASE_*` variables from `.env.local` | Not Started |
| Rebuild + full grep sweep: zero `supabase` matches in app code | Not Started |

**Exit gate:** `rg -i supabase` in code (excluding `node_modules`,
docs, git history) returns zero matches; `npm run build` passes.

### Phase 7 — Final verification

| Task | Status |
|---|---|
| `npm run build` + `npm run lint` + `npx tsc --noEmit` | Not Started |
| `npm run test` (Jest) | Not Started |
| `npm run test:e2e` (Playwright) | Not Started |
| Smoke-test all major pages on 3034 (home, books, authors, publishers, discussions, photos, events, admin, messages, notifications, profile, settings) | Not Started |
| Commit and push | Not Started |

## Progress Summary (word status, updated after every phase)

| Area | Files migrated | Total | Status |
|---|---|---|---|
| Convex foundation data layer (`convex/tables.ts`, `convex/tables_mutations.ts`, `lib/auth/convex-auth-action.ts`) | 3 | 3 | Complete |
| Fallback removal in `lib/convex-server.ts` + `app/actions/data.ts` | 2 | 2 | Complete |
| `app/api` | 0 | 196 | Not Started |
| `app/actions` | 0 | 19 | Not Started |
| `app/groups` + other `app/**` | 0 | 85 | Not Started |
| `components`, `hooks`, `contexts`, `utils`, `proxy.ts`, scripts | 0 | 24 | Not Started |
| `lib/**` | 0 | 31 | Not Started |
| tests / test-e2e | 0 | 5 | Not Started |
| RPC ports | 0 | 15 | Not Started |
| Realtime files | 0 | 16 | Not Started |
| `@ts-nocheck` cleared | 0 | 11 | Not Started |
| Supabase removal sweep | — | — | Not Started |

## Change Log

- **December 13, 2026** — Phase 0 complete. Built `convex/tables.ts`
  (list/listAll/getById/where/whereIn/whereOr/count),
  `convex/tables_mutations.ts` (insert/insertMany/update/updateWhere/
  deleteById/deleteWhere/upsert), and `lib/auth/convex-auth-action.ts`
  (requireConvexActionUser + getConvexActionUser). Fixed
  `publishers.listPublishers` ArgumentValidationError (args expanded to
  optional search/sortBy/limit/offset). Removed 41 fallback try/catch blocks
  from `lib/convex-server.ts` and rewrote `app/actions/data.ts` with no
  try/catch-return-empty pattern (27 functions, all preserved).
  `npx tsc --noEmit` exit 0; `npx convex codegen` exit 0; live smoke test
  against 3210 passed (books list/count/getById/where/whereOr +
  activityLikes insert/update/delete round-trip + queries.bookList.listBooks).
- **December 13, 2026** — Plan created. Baseline measured: 316 files,
  1401 call sites, tsc and codegen clean, Convex backend healthy on 3210.
  Phase 0 in progress.
