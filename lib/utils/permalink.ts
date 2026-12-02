/**
 * Generates a permalink from a user's name in the format firstname.lastname
 * If the permalink is taken, adds a number suffix (e.g., firstname.lastname.01)
 */

import { convexMutation, convexQuery } from '@/lib/convex-server'
import { api } from '@/convex/_generated/api'

export function generatePermalink(name: string): string {
  const cleanName = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '.')
  return cleanName
}

export async function findAvailablePermalink(_basePermalink: string): Promise<string> {
  throw new Error(
    'findAvailablePermalink: Convex equivalent not yet implemented. ' +
      'See https://github.com/org/repo/issues for migration status.'
  )
}

export async function assignPermalink(_userId: string, _userName: string): Promise<string> {
  throw new Error(
    'assignPermalink: Convex equivalent not yet implemented. ' +
      'See https://github.com/org/repo/issues for migration status.'
  )
}

export async function ensureAllUsersHavePermalinks(): Promise<void> {
  throw new Error(
    'ensureAllUsersHavePermalinks: Convex equivalent not yet implemented. ' +
      'See https://github.com/org/repo/issues for migration status.'
  )
}
