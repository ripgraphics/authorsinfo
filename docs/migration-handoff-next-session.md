# Migration Handoff — Next Session Plan

Created: 2026-12-01
Previous session achieved: local-only Convex dev, profile page ported, 120 filter fixes, production deploy pushed (`dd10a75`, `23f08fd`). This doc only covers what remains and must be done properly — **no fallbacks**.

---

## What must NOT be done in the next session

1. **No more fallbacks.** Any code that reads `__convexAuthJWT` directly or bridges `requireUser()` → `requireConvexUser()` is wrong. Every route that currently returns 401 on missing Supabase cookies must call Convex functions instead.
2. **No production deploys until fully verified locally in the browser.** Dev server + Playwright screenshot tests first. Hostinger auto-deploys on push — don't trigger it accidentally.
3. **Don't touch `.env.local` without explicit permission.** It points at `local:local-authors_info-authorsinfo`.

---

## Current state (facts only)

### Environment
- `CONVEX_DEPLOYMENT=local:local-authors_info-authorsinfo` in `.env.local` (dev only)
- Production URL baked via `.env.production.local`: `https://sleek-gerbil-105.convex.cloud`
- `SUPABASE_OFFLINE=1` forces every still-connected Supabase client to fail in ~4ms
- Local Convex backend is at `http://127.0.0.1:3210`; `npm run convex:dev` starts it
- `npm run convex:reset` clears and reseeds local data (Alice/Bob/Carol fixture users)
- `npm run convex:verify` runs 30 assertions against the local backend

### Production data (verified live)
- 313 users (each has `_id` + `supabaseId` UUID)
- `friends`: 9 rows (all status=pending)
- `reading_progress`: 79 rows
- `follows`: populated from imported data
- `images`: avatars keyed by `metadata.entity_type='user'`, `metadata.image_type='avatar'`
- Books keyed by `supabaseId` — no `id` field exists

### Deployed Convex functions
Pushed to `authors-info:authorsinfo:sleek-gerbil-105` (commit `dd10a75`):
- `queries/users:getProfilePageData` — full profile bundle (replaces ~350 lines of Supabase)
- All friends/reviews/follows queries fixed (120 filter bug fix)
- Seed/clear mutations are `internalMutation` (can't be called from a browser)

---

## What's left to do

### Priority 1 — Routes that 401 on every request (browser-visible errors NOW)

These three GET handlers return 401 when a user IS signed in through Convex Auth, because `requireUser()` validates against a dead Supabase Auth instance. The correct fix is Convex, not a fallback:

| File | Calls |
|---|---|
| `app/api/messages/route.ts` GET | group inbox |
| `app/api/messages/direct/route.ts` GET | direct conversations list |
| `app/api/messages/requests/route.ts` GET | pending requests |

**What to replace them with:**
- Create `convex/queries/messages/` queries: `getGroupInbox`, `getDirectConversations`, `getPendingRequests`
- Each query accepts `{ viewerId }` and reads the caller's id from `getAuthUserId(ctx, c.auth)`
- The Convex client automatically includes the access token; no cookie parsing needed
- Route handlers become thin wrappers around those queries

This removes the need for `lib/auth/require-convex-user.ts` entirely — delete that file once these three routes are done.

### Priority 2 — `app/api/timeline/route.ts` (line 404 error in screenshot)

This route reads `posts` / `likes` tables from Supabase. It's called by:
- `components/enterprise/enterprise-timeline-activities-optimized.tsx` line 402-407 (the exact stack trace shown)
- Likely many other timeline-consuming components

**What to build instead:**
- `convex/queries/timeline.ts` — `getTimelineActivities({ entityType, entityId, limit, offset })` that reads `activities` table (or whatever Convex table maps to posts)
- The route handler becomes a thin wrapper: parse search params, call the query, return JSON
- No `createRouteHandlerClientAsync()` anywhere near this route

### Priority 3 — Component-level Supabase fetches that will 401/error

These components make their own database calls instead of receiving data as props. Per the project rule in AGENTS.md ("Every component must be usable anywhere. No hardcoded API calls"), each must either:
- Receive data from a parent container, OR
- Be given its own Convex query

Known offenders found by grep above (non-exhaustive):
- `components/enterprise/enterprise-timeline-activities-optimized.tsx` — calls `/api/timeline` which calls Supabase (see #2)
- `components/book-cover-carousel.tsx` — fetches images from Supabase directly
- `components/entity/EditSectionModal.tsx` — fetches entity data from Supabase
- `app/actions/groups/*.ts` — 8 files calling `supabase.auth.getUser()` then querying Supabase tables

### Priority 4 — Delete dead helpers after coverage is complete

Once ALL consumers of these helpers have been migrated:
1. Delete `lib/auth/require-convex-user.ts` (temporary workaround, not an enterprise solution)
2. Update `lib/auth/require-auth.ts` to remove Supabase dependency or mark it legacy
3. Remove unused `@supabase/*` packages from `package.json` **only after zero imports remain**

Do NOT run `npm uninstall @supabase/*` while any file still imports them — that causes immediate breakage.

---

## How Convex Auth works in route handlers (what to replace `requireUser` with)

The CORRECT pattern — not a fallback — is:

```ts
// In convex/functions/auth/get-current-user.ts (already exists):
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) return null
    const user = await ctx.db.get("users", userId)
    return user ?? null
  },
})
```

Then in a route handler:

```ts
import { api } from '@/convex/_generated/api'
import { convexServer } from '@/lib/convex-server'
import { headers } from 'next/headers'

export async function GET() {
  // Get the raw access token from the request header (set automatically by
  // the Convex React client via the `credentials: 'include'` fetch).
  const h = await headers()
  const token = h.get('authorization')?.replace('Bearer ', '')

  // Pass the token so the Convex server verifies the signature server-side.
  const user = token
    ? await convexServer.query(api.auth.getCurrentUser, {}, { token })
    : null

  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }

  // ... rest of handler uses convexQuery(api.queries.*, ...)
}
```

Or simpler — use the built-in Convex middleware that already exists at
`@convex-dev/auth/server` / `@convex-dev/auth/ssr/nextjs`:

```ts
import { setupConvexAuthNextjs } from '@convex-dev/auth/ssr/nextjs'
import { api } from '@/convex/_generated/api'

const { isAuthenticatedNextjs } = setupConvexAuthNextjs({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  refreshSession: api.auth.refreshSession,
  isAuthenticated: api.auth.isAuthenticated,
})

export async function GET() {
  const isAuthed = await isAuthenticatedNextjs()
  if (!isAuthed) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  // authenticated — proceed with convexQuery
}
```

**Use THIS pattern.** Do NOT write your own JWT parser.

---

## Testing checklist before any push

Run locally, then verify in the browser:

1. `npm run convex:reset && npm run convex:verify` — 30/30 checks green
2. `npx convex dev` — start local backend
3. `npm run dev` — start dev server on 3034
4. Open http://localhost:3034 in browser
5. Sign in with Alice (`alice@example.test`, seed password `authorsinfo@2026`)
6. Navigate to: `/`, `/profile/aaaaaaaa-1111-4111-8111-111111111111`, `/authors`, `/books`
7. Verify NO console errors about "Supabase is offline"
8. Run `npm test` — all 289+ tests pass
9. Run `npm run lint` — zero TypeScript errors (prettier warnings OK)
10. Take Playwright screenshots of each page

Only after steps 4–10 pass with zero errors: `git add -A && git commit && git push origin main`

Hostinger will auto-deploy from `main`.

---

## Files created in previous session (reference)

- `convex/seed_dev.ts` — local fixture seed (internalMutation)
- `convex/clear_dev.ts` — local fixture wipe (internalMutation, requires confirm phrase)
- `scripts/reset-local-convex.mjs` — safe local reset script
- `scripts/verify-local-convex.mjs` — 30-assertion local verifier
- `convex/shared/images.ts` — shared avatar/cover resolver
- `convex/queries/users.ts` — added `getProfilePageData`
- `app/profile/[id]/page.tsx` — thin Convex consumer
- `app/profile/[id]/profile-data-client.tsx` — client re-query with viewer identity
- `docs/LOCAL-CONVEX-WORKFLOW.md` — workflow docs
- `docs/plans/CONVEX-MIGRATION-EXECUTION-PLAN.md` — task tracker (items 17–33 DONE)
- `.env.production.local` — production Convex URL (separate from .env.local)

---

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-12-01 | Do NOT use `requireConvexUser` as a permanent fallback | User rejected it as AI slop / not enterprise-grade. Every route must call Convex functions directly. |
| 2026-12-01 | Use `setupConvexAuthNextjs` for server-side auth checks | It handles JWT verification against the Convex cloud backend properly, including refresh. |
| 2026-12-01 | Never run `convex deploy` or `npm run build` for verification | Build bakes env vars; running it before verifying in dev can hide issues. Always verify in `npm run dev` first. |
