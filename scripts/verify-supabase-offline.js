// Temporary verification that the Supabase offline shim produces the
// PostgREST-shaped error that supabase-js converts into { data: null, error }.
const { createClient } = require('@supabase/supabase-js')

const offlineFetch = async (input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return new Response(
    JSON.stringify({
      message: `Supabase is offline (decommissioned). Blocked request to ${url}.`,
      code: 'SUPABASE_OFFLINE',
      details: null,
      hint: 'This data now lives in Convex.',
    }),
    { status: 400, statusText: 'Bad Request', headers: { 'content-type': 'application/json' } }
  )
}

const client = createClient('https://dead.supabase.co', 'fake-key', {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: offlineFetch },
})

async function main() {
  const started = Date.now()
  const { data, error } = await client.from('users').select('id').limit(1)
  const elapsed = Date.now() - started
  console.log('elapsed ms:', elapsed)
  console.log('data:', JSON.stringify(data))
  console.log('error:', JSON.stringify(error))
  if (elapsed > 1000) throw new Error('shim was not fast')
  if (data !== null) throw new Error('expected data === null')
  if (!error) throw new Error('expected an error object')
  console.log('PASS: fast, data null, error present')
}

main().catch((e) => {
  console.error('FAIL:', e.message)
  process.exit(1)
})
