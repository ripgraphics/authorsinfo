'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Loader } from 'lucide-react'

export function AdminAuthCheck({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const router = useRouter()
  // Auth check delegated to server-side Convex auth
  // Client-side check uses session token if available
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    async function loadUser() {
      try {
        const resp = await fetch('/api/auth/me')
        if (resp.ok) setUser(await resp.json())
      } catch {}
    }
    loadUser()
  }, [])

  useEffect(() => {
    async function checkAdminStatus() {
      try {
        if (!user) {
          router.push('/login')
          return
        }

        // Check admin role via API
        const resp = await fetch('/api/admin/check')
        if (!resp.ok) {
          router.push('/')
          return
        }
        
        const { isAdmin } = await resp.json()
        if (!isAdmin) {
          router.push('/')
          return
        }

        setIsAdmin(true)
      } catch (error) {
        console.error('Error checking admin status:', error)
        router.push('/')
      } finally {
        setIsLoading(false)
      }
    }

    checkAdminStatus()
  }, [router, user])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Checking admin access...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return null // Should redirect before this renders
  }

  return <>{children}</>
}
