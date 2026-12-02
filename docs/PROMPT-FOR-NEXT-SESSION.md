# Prompt for New Session — Convex Migration Continuation

Copy-paste this entire message into the new ChatGPT/Copilot session to continue work without losing context.

---

## CONTEXT TO READ FIRST (required before any code changes)

Read these three files IN ORDER, in this exact sequence:

1. `docs/migration-handoff-next-session.md` — full state summary, what's done/undone, gotchas
2. `docs/plans/CONVEX-MIGRATION-EXECUTION-PLAN.md` — tracking table with all 33 tasks; tasks 1–19, 22, 25–30 are DONE
3. `docs/LOCAL-CONVEX-WORKFLOW.md` — how to run the local backend and tests

Then read the AGENTS.md at the repo root to understand project conventions.

---

## WHAT IS COMPLETE (DO NOT REWORK)

### Infrastructure & env
- Local Convex dev backend on 127.0.0.1:3210 (`npm run convex:dev`)
- Production URL: `https://sleek-gerbil-105.convex.cloud` (baked via `.env.production.local`)
- `convex/seed_dev.ts` / `convex/clear_dev.ts` — internalMutation seed & clear helpers
- `scripts/reset-local-convex.mjs` — safe reset script (PowerShell-safe JSON args, local-only guard)
- `scripts/verify-local-convex.mjs` — 30 assertions against local backend
- `.env.local` points at local deployment — DO NOT change without permission

### Convex functions deployed (commit `dd10a75`)
- All friends queries + mutations rewritten against real `friends` table
- All reading_progress queries rewritten against real `reading_progress` table
- `queries/users:getProfilePageData` — single query replacing ~350 lines of Supabase
- Avatar resolution shared via `convex/shared/images.ts`
- **Critical fix**: 120 call sites changed from `q.eq('field', val)` → `q.eq(q.field('field'), val)` on v.any() tables (plain string form required inside `.withIndex()` ranges)
- Book keying changed from `book.id` → `book.supabaseId ?? book.id ?? book._id` (books have no `id` field)

### Pages/Components ported
- `app/profile/[id]/page.tsx` — thin Convex consumer with client re-query for viewer identity
- `lib/friends-server.ts` — delegated to Convex
- `components/binding-type-select.tsx`, `format-type-select.tsx` — prop-driven
- Floating chat polling stops when backend unavailable (stopped flag, commit `712f69d`)
- Supabase offline shim in all 6 client factories (~4ms failure instead of 15s DNS hang)

### Tests
- 289/289 pass, tsc clean, build passes, lint has 0 errors
- Playwright E2E not yet re-run after migration

---

## WHAT REMAINS — PRIORITY ORDER

### Priority 1: Routes returning 401 on live site (browser-visible RIGHT NOW)

These three GET handlers return 401 for signed-in users because `requireUser()` validates against dead Supabase Auth:

| File | What it does |
|---|---|
| `app/api/messages/route.ts` GET | Group inbox list |
| `app/api/messages/direct/route.ts` GET | Direct conversations list |
| `app/api/messages/requests/route.ts` GET | Pending friend/message requests |

**Correct approach (NO fallbacks):** Create Convex queries that accept an explicit `viewerId` argument. The caller passes their token through the existing Convex client which includes it automatically. Route handler becomes:

```ts
import { api } from '@/convex/_generated/api'
import { convexQuery } from '@/lib/convex-server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  // Get user id from wherever it's available (Convex cookie, auth header, etc.)
  // Call Convex query with viewerId
  const result = await convexQuery(api.queries.messages.getGroupInbox, { ... })
  return NextResponse.json(result)
}
```

The Convex query itself reads the real user id via `getAuthUserId(ctx, c.auth)` — no cookie parsing in route handlers.

**Do NOT:** Read `__convexAuthJWT` directly, bridge `requireUser()` → alternative auth, or hardcode anything.

### Priority 2: Timeline route causing line-404 error

`app/api/timeline/route.ts` calls Supabase `posts` table. Called by:
- `components/enterprise/enterprise-timeline-activities-optimized.tsx` line 402
- Any other component rendering activity timelines

Create `convex/queries/timeline.ts` with `getTimelineActivities({ entityType, entityId, limit, offset })`. Rewrite the route as a thin wrapper.

### Priority 3: Component-level Supabase fetches

Search for these patterns — each one will fail when Supabase is decommissioned:
- `supabase.auth.getUser()` in any file → needs Convex auth check
- `createRouteHandlerClientAsync()` or `createServerComponentClientAsync()` → needs replacement
- Any component making its own DB calls instead of receiving data as props

Files known to contain these (not exhaustive):
- `app/actions/groups/*.ts` (8 files with `supabase.auth.getUser()`)
- `components/book-cover-carousel.tsx`
- `components/entity/EditSectionModal.tsx`
- `app/api/*` routes still using `createRouteHandlerClientAsync`

### Priority 4: Remaining API routes (~176 files still import Supabase)

Use grep/search to find all remaining `from '@/lib/supabase'` imports across `app/api/**` and `app/actions/**`. These need Convex equivalents OR graceful degradation to empty arrays (acceptable for admin/debug routes).

---

## VERIFICATION CHECKLIST (must pass before claiming done)

1. `npm run convex:reset && npm run convex:verify` — 30/30 PASS
2. `npx convex dev --typecheck=disable` — start local backend
3. `npm run dev` — start dev server on :3034
4. Open http://localhost:3034 in browser
5. Sign in as Alice (alice@example.test, password: authorsinfo@2026)
6. Navigate to profile, messages, timeline pages — NO console errors about "Supabase is offline"
7. Run `npm test` — ALL 289+ tests pass
8. Run `npx tsc --noEmit` — ZERO TypeScript errors
9. Run `npm run build` — SUCCESS
10. Take Playwright screenshots of each page

Only AFTER steps 4-10 show zero errors: commit and push. Hostinger auto-deploys from main.

---

## KEY GOTCHAS TO REMEMBER

1. **v.any() tables**: filter with `q.eq(q.field('field'), val)`. Inside `.withIndex()` ranges: plain string form only (`q.eq('field', val)`). This distinction caused the 120-row silent bug.
2. **Books have no `id`**: always key by `supabaseId ?? id ?? _id`
3. **`useAuthToken()` semantics**: undefined=loading, null=signed-out, string=signed-in. Don't treat undefined as signed-out.
4. **Env layering**: `.env.local` = local-only, `.env.production.local` = production URL for builds. Do NOT put production CONVEX_DEPLOYMENT in `.env.local`.
5. **convex dev rewrites `.env.local`**: never manually edit CONVEX_DEPLOYMENT there.
6. **Internal mutations**: seed_dev and clear_dev are `internalMutation` — they reject non-CLI invocations via confirm phrase.
7. **Hostinger auto-deploys on push to main** — do not accidentally trigger a deploy while still testing locally.

---

## USEFUL COMMANDS

```bash
npm run convex:dev          # Start local Convex backend
npm run convex:reset        # Clear + reseed local data
npm run convex:verify       # Run 30 assertion checks against local
npm run convex:check-prod   # Read-only smoke test against production
npm run dev                 # Start Next.js dev on :3034
npm run build               # Production build
npm run test                # Jest suite
npx tsc --noEmit            # TypeScript type check
git log --oneline -5        # See recent commits
```

---

END OF PROMPT