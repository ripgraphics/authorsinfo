'use client'

import { useEffect, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { UserCard } from './user-card'

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Use Convex query
  const convexUsers = useQuery(api.queries.users.listUsers) ?? []

  useEffect(() => {
    if (convexUsers && convexUsers.length > 0) {
      setUsers(convexUsers as any[])
      setLoading(false)
    }
  }, [convexUsers])

  // If Convex returns nothing after a short delay, show empty state
  useEffect(() => {
    const timer = setTimeout(() => {
      if (loading && users.length === 0) {
        setLoading(false)
      }
    }, 3000)
    return () => clearTimeout(timer)
  }, [loading, users.length])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="py-4">
          <h1 className="text-3xl font-bold tracking-tight">All Users</h1>
          <p className="text-muted-foreground mt-2">Loading users...</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow-sm p-4 animate-pulse">
              <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4" />
              <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="py-4">
          <h1 className="text-3xl font-bold tracking-tight">All Users</h1>
        </div>
        <div className="text-center py-12 text-red-600">Error: {error}</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="py-4">
        <h1 className="text-3xl font-bold tracking-tight">All Users</h1>
        <p className="text-muted-foreground mt-2">
          Browse and discover users from our community. ({users.length} users)
        </p>
      </div>
      {users.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {users.map((user: any) => (
            <UserCard
              key={user._id || user.supabaseId || user.id}
              user={{
                id: user._id || user.supabaseId || user.id,
                name: user.name || 'Unknown',
                permalink: user.permalink,
              }}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">No users found.</div>
      )}
    </div>
  )
}
