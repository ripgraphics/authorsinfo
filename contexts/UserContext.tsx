'use client'

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAuthToken } from '@convex-dev/auth/react'
import { useQuery } from 'convex/react'
import { api } from '../convex/_generated/api'

/** Shape expected by every consumer of UserContext — matches the legacy supabase.User shape. */
interface UserWithRole {
  id: string          // Convex _id (primary); was Supabase UUID before migration
  userId?: string     // alias for id
  supabaseId?: string | null
  email: string
  name: string | null
  role: string
  permalink: string | null
  avatar_url: string | null
  [key: string]: unknown
}

interface UserContextType {
  user: UserWithRole | null
  loading: boolean
  refreshUser: () => Promise<void>
}

const UserContext = createContext<UserContextType | undefined>(undefined)

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserWithRole | null>(null)
  const [loading, setLoading] = useState(true)

  // Convex auth token state:
  //   undefined -> still loading
  //   null      -> signed out
  //   string    -> signed in
  const token = useAuthToken()
  const isTokenLoading = token === undefined
  const isAuthenticated = typeof token === 'string'

  // Fetch current user from Convex when authenticated. `useQuery` must be
  // called unconditionally (rules of hooks); pass "skip" while signed out.
  const convexUser = useQuery(
    api.auth.getCurrentUser,
    isAuthenticated ? {} : 'skip'
  )

  // Map Convex user -> legacy shape.
  useEffect(() => {
    // Token still resolving — keep loading.
    if (isTokenLoading) return

    // Signed out.
    if (!isAuthenticated) {
      setUser(null)
      setLoading(false)
      return
    }

    // Signed in but the user query has not resolved yet.
    if (convexUser === undefined) return

    // Signed in but no matching app user row.
    if (convexUser === null) {
      setUser(null)
      setLoading(false)
      return
    }

    setUser({
      id: convexUser.userId,
      userId: convexUser.userId,
      supabaseId: convexUser.supabaseId ?? null,
      email: convexUser.email,
      name: convexUser.name,
      role: convexUser.role ?? 'user',
      permalink: convexUser.permalink ?? null,
      avatar_url: convexUser.avatar_url ?? null,
    })
    setLoading(false)
  }, [isTokenLoading, isAuthenticated, convexUser])

  // Refresh user data (for manual refresh).
  const refreshUser = async () => {
    // No-op since Convex queries are reactive
  }

  const value: UserContextType = {
    user,
    loading,
    refreshUser,
  }

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}

export function useUser() {
  const context = useContext(UserContext)
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}

// Backward compatibility hook
export function useAuth() {
  const { user, loading } = useUser()
  return { user, loading }
}
