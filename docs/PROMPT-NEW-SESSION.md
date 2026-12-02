# Copy-paste this into a new session to continue the Convex migration

---

You are continuing the Convex migration of this Next.js app (currently at Hostinger, formerly on Vercel + Supabase). Read these files FIRST before doing anything else:

1. `docs/migration-handoff-next-session.md` — full handoff with current state and what's left
2. `docs/plans/CONVEX-MIGRATION-EXECUTION-PLAN.md` — task tracker (items 34+ are NOT STARTED)
3. `docs/LOCAL-CONVEX-WORKFLOW.md` — how local dev works
4. `convex/_generated/ai/guidelines.md` — Convex API rules that override training data

## Critical Context

**Goal**: Remove ALL Supabase dependencies. No fallbacks, no cookie parsing shortcuts. Every route/auth check must use Convex directly.

**Current deployment**: Production Convex is `authors-info:authorsinfo:sleek-gerbil-105` at `https://sleek-gerbil-105.convex.cloud`. Site is `https://authorsinfo.com` on Hostinger.

**Local dev**: Run `npx convex dev` (starts on port 3210) then `npm run dev` (port 3034). All testing happens here — NEVER deploy until browser-tested.

**Environment**: `.env.local` has `CONVEX_DEPLOYMENT=local:...` and `NEXT_PUBLIC_CONVEX_URL=http://127.0.0.1:3210`. Production URL is in `.env.production.local` (gitignored). Never edit `.env.local` manually — `convex dev` rewrites it.

## What's Done (Verified)
- Profile page fully ported to Convex (`getProfilePageData`)
- 120 filter bugs fixed across 18 convex files  
- Friends queries/mutations working
- Avatar resolution from `images` table
- Local seed harness + 30-assertion verify script
- 289/289 tests pass, tsc clean

## What's Left (Priority Order)

### P0 — Causes live errors RIGHT NOW
These routes return 401 to signed-in users because `requireUser()` checks dead Supabase Auth:
- `app/api/messages/route.ts` GET
- `app/api/messages/direct/route.ts` GET  
- `app/api/messages/requests/route.ts` GET
- `app/api/timeline/route.ts` (the component calls this and gets "Database query error" at line 404)

### P1 — Components making direct Supabase calls
These need Convex queries instead. Read each component to understand what it fetches:
- `components/enterprise/enterprise-timeline-activities-optimized.tsx`
- `components/book-cover-carousel.tsx`
- `components/entity/EditSectionModal.tsx`
- All `app/actions/groups/*.ts` files (~8 files)
- ~40 more API routes still using `createRouteHandlerClientAsync()` or `supabaseAdmin`

### P2 — Cleanup (after all consumers migrated)
- Delete unused `lib/supabase/*` helpers
- Remove `@supabase/*` packages from package.json
- Remove remaining Supabase env vars from .env.local

## How to Auth in Route Handlers (THE CORRECT WAY)

Do NOT parse cookies or add fallbacks. Use the built-in Convex SSR helper:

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
  if (!isAuthed) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  // authenticated -> use convexQuery(api.queries.*, ...)
}
```

## Key Gotchas (Read Carefully)

1. **v.any() tables**: On catch-all tables declared as `defineTable(v.any())`, you MUST write filters as `q.eq(q.field('field'), value)`. The string form `q.eq('field', value)` compiles and runs but silently returns ZERO rows. EXCEPTION: inside `.withIndex('idx', q => q.eq('field', val))` the plain string IS correct — `IndexRangeBuilder` has no `.field()`.

2. **Books have no `id` field**: Imported books key by `supabaseId` (UUID) or `_id` (Convex). Never guard on `book.id`. Always use: `book.supabaseId ?? book.id ?? book._id`.

3. **Friendships are bidirectional**: A row in `friends` with `user_id=A, friend_id=B, status='accepted'` means A and B are friends. The `otherParty()` helper in `convex/shared/friends.ts` handles this.

4. **Don't deploy without browser verification**: Run `npm run convex:verify`, start `npm run dev`, open http://localhost:3034 in browser, navigate to affected pages, confirm zero console errors, THEN commit and push.

## Verification Commands
```bash
npm run convex:reset    # clear + reseed local
npm run convex:verify   # 30 assertions
npm run test            # 289 unit tests
npx tsc --noEmit        # type check
npm run build           # production build check
```

## Before You Touch Any Code

- Read the file you're editing first
- Check if a similar pattern already exists elsewhere
- Run the relevant verify/test command after changes
- Report actual output, don't assume success
