/**
 * Server-side Convex Auth helpers for Next.js route handlers.
 *
 * Uses `setupConvexAuthNextjs` (the enterprise-grade pattern) instead of raw
 * JWT cookie parsing. Per the migration handoff doc, do NOT parse cookies or
 * add fallbacks.
 */
import { setupConvexAuthNextjs } from '@convex-dev/auth/ssr/nextjs'
import { api } from '@/convex/_generated/api'

export interface AuthenticatedConvexRoute {
  user: { id: string; name?: string | null; email: string }
  /**
   * The caller's Convex access token. Pass it as `{ token }` to
   * `fetchMutation`/`fetchQuery` from `convex/nextjs` — those helpers do not
   * forward cookies, so a mutation that calls `getAuthUserId` would otherwise
   * run unauthenticated.
   */
  accessToken: string
}

// Setup is done lazily on first call so Jest can mock this module without
// triggering the @convex-dev/auth/ssr/nextjs ESM-only dependency at compile
// time. The singleton is cached per-process for real SSR usage.
let _cached: Awaited<ReturnType<typeof import('@convex-dev/auth/ssr/nextjs').setupConvexAuthNextjs>> | null = null

async function getAuthSetup() {
  if (!_cached) {
    const { setupConvexAuthNextjs } = await import('@convex-dev/auth/ssr/nextjs')
    _cached = setupConvexAuthNextjs({
      convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
      refreshSession: api.auth.refreshSession,
      isAuthenticated: api.auth.isAuthenticated,
    })
  }
  return _cached
}

/**
 * Server Component provider that hydrates the client-side auth session with
 * the access token read server-side.
 */
export async function ConvexAuthNextjsServerProvider({ children }: { children: React.ReactNode }) {
  const { ConvexAuthNextjsServerProvider: Provider } = await getAuthSetup()
  // Use createElement to avoid JSX parsing issues with Next.js's SWC Jest transformer.
  return require('react').createElement(Provider, null, children)
}

export { getAuthSetup as _getAuthSetup }

/**
 * Returns `{ ok: true, context }` when the current request carries a valid
 * signed-in session, or `{ ok: false, response }` (401) otherwise.
 *
 * Verifies the access token against the Convex backend (which checks its
 * signature), so a forged cookie cannot fake authentication.
 */
export async function requireConvexUser(): Promise<{
  ok: true
  context: AuthenticatedConvexRoute
} | { ok: false; response: Response }> {
  const authSetup = await getAuthSetup()
  const accessToken = await authSetup.convexAuthNextjsAccessToken()
  if (!accessToken) {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      ),
    }
  }

  // Verify the access token against the Convex backend and fetch the user
  // identity with that token. This avoids raw cookie parsing while preserving
  // the SSR auth package's httpOnly-cookie session model.
  const { ConvexHttpClient } = await import('convex/browser')
  const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
  client.setAuth(accessToken)
  const user = await client.query(api.auth.getCurrentUser, {})
  if (!user) {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      ),
    }
  }

  return {
    ok: true,
    context: {
      user: {
        id: user.userId,
        name: user.name ?? null,
        email: user.email,
      },
      accessToken,
    },
  }
}

/**
 * Like `requireConvexUser`, but returns `null` instead of a 401 when the
 * request is unauthenticated. Use for routes that must serve public content
 * (e.g. public photo albums) while still knowing the viewer when signed in.
 */
export async function getOptionalConvexUser(): Promise<{
  user: { id: string; name?: string | null; email: string }
} | null> {
  const authSetup = await getAuthSetup()
  const accessToken = await authSetup.convexAuthNextjsAccessToken()
  if (!accessToken) return null

  const { ConvexHttpClient } = await import('convex/browser')
  const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
  client.setAuth(accessToken)
  const user = await client.query(api.auth.getCurrentUser, {})
  if (!user) return null

  return {
    user: {
      id: user.userId,
      name: user.name ?? null,
      email: user.email,
    },
  }
}
