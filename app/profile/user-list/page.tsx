'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'

export const dynamic = 'force-dynamic'

export default function UserListPage() {
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Use Convex query — listUsers fetches up to 500 users
  const convexUsers = useQuery(api.queries.users.listUsers) ?? []

  useEffect(() => {
    if (convexUsers && convexUsers.length > 0) {
      setUsers(convexUsers.slice(0, 30) as any[])
      setLoading(false)
    }
  }, [convexUsers])

  // Fallback timeout in case Convex is slow
  useEffect(() => {
    const timer = setTimeout(() => {
      if (loading) {
        setLoading(false)
        if (users.length === 0) {
          setError(null) // Show "no users" instead of error
        }
      }
    }, 5000)
    return () => clearTimeout(timer)
  }, [loading, users.length])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="py-4">
          <h1 className="text-3xl font-bold tracking-tight">User Profiles</h1>
          <p className="text-muted-foreground mt-2">Loading profiles...</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden animate-pulse">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src="" />
                    <AvatarFallback>U</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="h-5 bg-gray-200 rounded w-32 mb-2" />
                    <div className="h-3 bg-gray-100 rounded w-20" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-9 bg-gray-100 rounded w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="py-4">
          <h1 className="text-3xl font-bold tracking-tight">User Profiles</h1>
        </div>
        <div className="text-center py-12 text-red-600">Error: {error}</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="py-4">
        <h1 className="text-3xl font-bold tracking-tight">User Profiles</h1>
        <p className="text-muted-foreground mt-2">
          Browse users and view their public profiles ({users.length} shown)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.length > 0 ? (
          users.map((user) => (
            <Card key={user._id || user.supabaseId || user.id} className="overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage
                      src={`/placeholder.svg?text=${user.name?.[0] || 'U'}`}
                    />
                    <AvatarFallback>{user.name?.[0] || 'U'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-xl">{user.name || 'Unnamed User'}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Joined{' '}
                      {user.created_at
                        ? new Date(user.created_at).toLocaleDateString()
                        : '—'}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex justify-end">
                  <Link
                    href={
                      user.permalink
                        ? `/profile/${user.permalink}`
                        : `/profile/${user._id || user.supabaseId || user.id}`
                    }
                  >
                    <Button>View Profile</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <h3 className="text-lg font-medium">No users found</h3>
            <p className="text-muted-foreground mt-1">
              The database may be initializing. Try again shortly.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
