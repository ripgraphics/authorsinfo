/**
 * Server-action auth helper for Convex.
 *
 * Resolves the current signed-in Convex user from the httpOnly session cookie
 * and returns an authenticated ConvexHttpClient plus the user identity.
 *
 * This is the Convex-native replacement for every
 * `supabase.auth.getUser()` call inside a server action. It fails fast
 * (throws) when there is no valid session — no fallback, no empty return.
 */
import { ConvexHttpClient } from 'convex/browser'
import { api } from '@/convex/_generated/api'
import { _getAuthSetup } from './convex-ssr'

export interface ConvexActionUser {
  id: string
  supabaseId: string | null
  email: string
  name: string | null
  role: string
  avatarUrl: string | null
}

export interface AuthenticatedConvexAction {
  client: ConvexHttpClient
  user: ConvexActionUser
}

/**
 * Returns an authenticated Convex client and the current user for a server
 * action. Throws when the request is not signed in (fail fast).
 */
export async function requireConvexActionUser(): Promise<AuthenticatedConvexAction> {
  const authSetup = await _getAuthSetup()
  const accessToken = await authSetup.convexAuthNextjsAccessToken()
  if (!accessToken) {
    throw new Error('Authentication required')
  }

  const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
  client.setAuth(accessToken)

  const user = await client.query(api.auth.getCurrentUser, {})
  if (!user) {
    throw new Error('Authentication required')
  }

  return {
    client,
    user: {
      id: user.userId,
      supabaseId: user.supabaseId ?? null,
      email: user.email,
      name: user.name ?? null,
      role: user.role ?? 'user',
      avatarUrl: user.avatar_url ?? null,
    },
  }
}

/**
 * Returns the current user for a server action, or null when signed out.
 * Use only for actions that legitimately work without a session. This is not
 * a fallback: it resolves the session token and returns null only when the
 * request genuinely carries no session; real errors still propagate.
 */
export async function getConvexActionUser(): Promise<ConvexActionUser | null> {
  const authSetup = await _getAuthSetup()
  const accessToken = await authSetup.convexAuthNextjsAccessToken()
  if (!accessToken) {
    return null
  }

  const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
  client.setAuth(accessToken)

  const user = await client.query(api.auth.getCurrentUser, {})
  if (!user) {
    return null
  }

  return {
    id: user.userId,
    supabaseId: user.supabaseId ?? null,
    email: user.email,
    name: user.name ?? null,
    role: user.role ?? 'user',
    avatarUrl: user.avatar_url ?? null,
  }
}
