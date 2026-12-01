'use client'

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAuthToken } from '@convex-dev/auth/react'
import { useQuery } from 'convex/react'
import { api } from '../convex/_generated/api'
import { debounce } from '@/lib/request-utils'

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
  const isInitialized = React.useRef(false)

  // Debounced setUser to reduce state updates
  const debouncedSetUser = React.useMemo(() => debounce(setUser, 100), [])

  // Convex auth token state — null while loading, then a string or null.
  const token = useAuthToken()
  const isAuthenticated = token !== null
  const authLoading = token === null && !isInitialized.current

  // Fetch current user from Convex when authenticated.
  // Only call useQuery when we have a token; otherwise skip entirely to avoid
  // passing an undefined function reference during static generation.
  const convexUser = isAuthenticated
    ? useQuery(api.auth.getCurrentUser, {})
    : undefined

  // Map Convex user → legacy shape.
  useEffect(() => {
    if (!isInitialized.current && token !== null) {
      isInitialized.current = true
    }
    if (token === null && !isInitialized.current) return // still loading
    if (!isAuthenticated) {
      if (isInitialized.current) {
        debouncedSetUser(null)
        setLoading(false)
      }
      return
    }
    if (!convexUser) return // still loading

    const mapped: UserWithRole = {
      id: convexUser.userId,
      userId: convexUser.userId,
      supabaseId: convexUser.supabaseId ?? null,
      email: convexUser.email,
      name: convexUser.name,
      role: convexUser.role ?? 'user',
      permalink: convexUser.permalink ?? null,
      avatar_url: convexUser.avatar_url ?? null,
    }
    debouncedSetUser(mapped)
    setLoading(false)
  }, [token, isAuthenticated, convexUser])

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
