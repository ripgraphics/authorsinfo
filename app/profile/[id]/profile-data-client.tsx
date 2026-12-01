'use client'

import React from 'react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useAuth } from '@/hooks/useAuth'
import { ClientProfilePage } from './client'

/**
 * Profile page data loader.
 *
 * Server-rendered content arrives as `initialData` so the first paint is
 * complete and crawlable. Once Convex auth resolves, this component re-runs the
 * same query with the viewer's id so privacy rules and mutual-friend counts
 * apply — as a reactive query, so a follow/friend change updates the page with
 * no refetch.
 *
 * `initialData` is anonymous (viewerId omitted). For a signed-in viewer the
 * query briefly returns `undefined` again while it re-subscribes, so the
 * server-rendered values are kept on screen — no flash of empty stats.
 */
type ProfilePageData = NonNullable<
  ReturnType<typeof useQuery<typeof api.queries.users.getProfilePageData>>
>

interface ProfileDataClientProps {
  /** Raw route param: Supabase UUID, Convex _id, or permalink. */
  id: string
  initialData: ProfilePageData
}

export function ProfileDataClient({ id, initialData }: ProfileDataClientProps) {
  const { user, loading } = useAuth()

  // While auth is still resolving we keep the anonymous view. Once the viewer is
  // known the query re-runs with their id. Consumers may hold either the Convex
  // _id or the imported Supabase UUID, so prefer the UUID (the value the
  // imported tables are keyed by) and fall back to the Convex id.
  const viewerId = loading || !user ? undefined : (user.supabaseId ?? user.id)

  const data = useQuery(
    api.queries.users.getProfilePageData,
    viewerId ? { id, viewerId } : { id }
  )

  // `useQuery` returns `undefined` while (re)subscribing, so fall back to the
  // server-rendered anonymous result rather than flashing an empty page.
  const resolved = data ?? initialData

  return (
    <ClientProfilePage
      user={resolved.user}
      userStats={resolved.userStats}
      avatarUrl={resolved.avatarUrl}
      coverImageUrl={resolved.coverImageUrl}
      followers={resolved.followers}
      followersCount={resolved.followersCount}
      friends={resolved.friends}
      friendsCount={resolved.friendsCount}
      books={resolved.books}
      currentlyReadingBooks={resolved.currentlyReadingBooks}
      params={{ id: resolved.user.id }}
    />
  )
}