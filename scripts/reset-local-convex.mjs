#!/usr/bin/env node
/**
 * Reset and reseed the LOCAL Convex dev deployment.
 *
 * Why a script instead of two CLI commands: PowerShell strips the double quotes
 * out of a JSON argument when it hands it to a native executable, so
 *   npx convex run clear_dev:clearDevData '{"confirm":"DELETE_LOCAL_ONLY"}'
 * arrives at the CLI as {confirm:DELETE_LOCAL_ONLY} and fails to parse. Passing
 * the arguments as an array to the Convex CLI entry point directly (no shell)
 * avoids the mangling entirely.
 *
 * This script refuses to run against anything but a local deployment.
 *
 * Usage:
 *   node scripts/reset-local-convex.mjs
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(here, '..')
const convexBin = join(projectRoot, 'node_modules', 'convex', 'bin', 'main.js')

if (!existsSync(convexBin)) {
  console.error(`Could not find the Convex CLI at ${convexBin}. Run npm install first.`)
  process.exit(1)
}

/**
 * Read a single key out of an env file without pulling in dotenv.
 * Later files win, mirroring how Next.js layers env files.
 */
const readEnvFile = file => {
  const path = join(projectRoot, file)
  if (!existsSync(path)) return {}
  const entries = {}
  for (const rawLine of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    entries[key] = value
  }
  return entries
}

const fileEnv = {
  ...readEnvFile('.env'),
  ...readEnvFile('.env.local'),
  ...(process.env.NODE_ENV === 'production' ? {} : readEnvFile('.env.development.local')),
}

const deployment = process.env.CONVEX_DEPLOYMENT ?? fileEnv.CONVEX_DEPLOYMENT ?? ''

// A local deployment is addressed as `local:<name>` and is served on 127.0.0.1.
// Anything else (a `team:project:deployment` triple, or `prod`) is cloud and is
// not something this script is allowed to touch.
const isLocalDeployment = deployment.startsWith('local:')

if (!isLocalDeployment) {
  console.error(
    [
      'Refusing to reset: this script only operates on a LOCAL Convex deployment.',
      '',
      `  CONVEX_DEPLOYMENT is currently "${deployment || '(unset)'}"`,
      '',
      'Set CONVEX_DEPLOYMENT=local:<name> in .env.local (a local deployment is',
      'created by `npx convex dev --configure existing ... --dev-deployment local`),',
      'then run this script again.',
    ].join('\n')
  )
  process.exit(1)
}

const run = (functionName, args) => {
  const argv = [convexBin, 'run', functionName]
  if (args !== undefined) argv.push(JSON.stringify(args))

  return execFileSync(process.execPath, argv, {
    cwd: projectRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CONVEX_DEPLOYMENT: deployment },
  })
}

console.log(`Resetting the LOCAL Convex deployment (${deployment})`)
console.log('  This only affects data under .convex/local — production is untouched.\n')

process.stdout.write('Clearing… ')
const cleared = run('clear_dev:clearDevData', { confirm: 'DELETE_LOCAL_ONLY' })
console.log('done')

const totals = JSON.parse(cleared)
const clearedRows = Object.values(totals).reduce((sum, n) => sum + n, 0)
console.log(`  removed ${clearedRows} row(s): ${JSON.stringify(totals)}\n`)

process.stdout.write('Seeding… ')
run('seed_dev:seed')
console.log('done')
console.log('  inserted 3 users, 2 friendships, 1 follow, 1 book,')
console.log('  1 reading-progress row pair, 2 avatar images, 1 privacy row\n')

console.log('Reset complete. Next:')
console.log('  node scripts/verify-local-convex.mjs')
