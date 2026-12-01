/**
 * Supabase offline shim.
 *
 * The Supabase project backing this app has been decommissioned. Every
 * `supabase.from(...)` / `supabase.auth.*` call would otherwise attempt a real
 * network request to a host that no longer resolves, and each one would block
 * for the full 15s client timeout before failing. With ~330 call sites that
 * turns every page render into a multi-minute hang.
 *
 * Instead of removing every call site at once, we intercept the client's
 * `fetch` and answer immediately with a PostgREST-shaped error response. That
 * is exactly the shape `supabase-js` already converts into
 * `{ data: null, error }`, so every existing `if (error) return []` /
 * `if (error) redirect('/login')` branch keeps working — the app degrades to
 * empty states instead of hanging.
 *
 * Set `SUPABASE_OFFLINE=0` to disable the shim (e.g. if a replacement project
 * is ever provisioned).
 */

// 400 rather than 503: supabase-js retries 5xx responses with backoff, which
// would turn every blocked call into a multi-second stall. A 4xx is returned to
// the caller immediately as `{ data: null, error }`.
const OFFLINE_STATUS = 400

/** True when Supabase calls should be short-circuited instead of sent. */
export function isSupabaseOffline(): boolean {
  // `NEXT_PUBLIC_*` is inlined at build time so the browser bundle sees it too.
  const flag = process.env.NEXT_PUBLIC_SUPABASE_OFFLINE ?? process.env.SUPABASE_OFFLINE
  if (flag === '0' || flag === 'false') return false
  return true
}

function offlineBody(path: string): string {
  return JSON.stringify({
    message: `Supabase is offline (decommissioned). Blocked request to ${path}.`,
    code: 'SUPABASE_OFFLINE',
    details: null,
    hint: 'This data now lives in Convex. Port the call site to a Convex query/mutation.',
  })
}

/**
 * A `fetch` implementation that never touches the network while Supabase is
 * offline. Returns a 503 with a PostgREST error body so `supabase-js` resolves
 * with `{ data: null, error }` rather than throwing.
 */
export const offlineFetch: typeof fetch = async (input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return new Response(offlineBody(url), {
    status: OFFLINE_STATUS,
    statusText: 'Bad Request',
    headers: { 'content-type': 'application/json' },
  })
}

/**
 * Wrap a fetch implementation so it short-circuits while Supabase is offline
 * and otherwise delegates to the supplied implementation.
 */
export function withOfflineGuard(inner?: typeof fetch): typeof fetch {
  return async (input, init) => {
    if (isSupabaseOffline()) return offlineFetch(input, init)
    return (inner ?? fetch)(input, init)
  }
}
