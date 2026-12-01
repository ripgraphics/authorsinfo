import { notFound } from 'next/navigation'
import { api } from '@/convex/_generated/api'
import { convexServer } from '@/lib/convex-server'
import { ProfileDataClient } from './profile-data-client'

export const dynamic = 'force-dynamic'

interface ProfilePageProps {
  params: Promise<{ id: string }>
}

/**
 * Profile page.
 *
 * The user record, stats, avatar/cover, friends, followers and shelves all come
 * from one Convex query (`queries.users.getProfilePageData`) instead of the
 * ~350 lines of sequential Supabase calls this page used to run.
 *
 * Fetched anonymously on the server so the page stays server-rendered and
 * crawlable; `ProfileDataClient` then re-runs the same query with the signed-in
 * viewer's id so privacy rules and mutual-friend counts apply.
 */
export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params

  let data
  try {
    data = await convexServer.query(api.queries.users.getProfilePageData, { id })
  } catch {
    notFound()
  }

  if (!data) notFound()

  return <ProfileDataClient id={id} initialData={data} />
}