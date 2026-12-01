'use client'

import type { ReactNode } from 'react'
import { ConvexAuthProvider as AuthProvider } from '@convex-dev/auth/react'
import { convex } from '../lib/convex-client'
import { api } from '../convex/_generated/api'

interface ConvexAuthProviderProps {
  children: ReactNode
}

/**
 * ConvexAuthProvider wires the Convex client to Convex Auth v2.
 * Replaces Supabase Auth: tokens are minted by the auth component and
 * refreshed automatically by the provider.
 */
export function ConvexAuthProvider({ children }: ConvexAuthProviderProps) {
  return (
    <AuthProvider
      client={convex}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      {children}
    </AuthProvider>
  )
}
