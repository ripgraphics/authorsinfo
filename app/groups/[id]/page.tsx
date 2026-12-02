import { notFound, redirect } from 'next/navigation'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import type { Group } from '@/types/group'
import { ClientGroupPage } from './client'
import { getFollowers, getFollowersCount } from '@/lib/follows-server'
import { convexServer } from '@/lib/convex-server'

interface GroupPageProps {
  params: Promise<{
    id: string
  }>
}

async function getGroup(id: string): Promise<Group | null> {
  try {
    const group = await convexServer.query(api.queries.groups.getGroup, { id })
    if (!group) return null
    return {
      id: (group as any).supabaseId ?? (group as any)._id,
      name: (group as any).name ?? '',
      description: (group as any).description ?? null,
      is_private: (group as any).isPrivate ?? false,
      cover_image_url: (group as any).coverImageUrl ?? null,
      avatar_url: (group as any).avatarUrl ?? null,
      created_at: new Date((group as any).createdAt ?? Date.now()).toISOString(),
    } as Group
  } catch (error) {
    console.error('Error fetching group:', error)
    return null
  }
}

async function getGroupMembers(groupId: string) {
  try {
    const members = await convexServer.query(api.queries.groups.getGroupMembers, { groupId })
    return members.map((m: any) => ({
      id: m.userId,
      name: m.user?.name ?? 'Unknown User',
      avatar: m.user?.avatarUrl ?? null,
      role: 'member' as const,
      joined_at: m.joinedAt ? new Date(m.joinedAt).toISOString() : '',
      status: m.status ?? 'active',
      user_id: m.userId,
      user: m.user ?? null,
    }))
  } catch (error) {
    console.error('Error fetching group members:', error)
    return []
  }
}

async function getGroupBooks(groupId: string) {
  try {
    const books = await convexServer.query(api.queries.groups.getGroupBooks, { groupId })
    return books.map((b: any) => ({
      id: b._id,
      title: b.title ?? '',
      coverImage: b.coverUrl ? { url: b.coverUrl } : undefined,
    }))
  } catch (error) {
    console.error('Error fetching group books:', error)
    return []
  }
}

async function getGroupDiscussions(groupId: string) {
  try {
    const discussions = await convexServer.query(api.queries.discussions.listDiscussions, { groupId, limit: 10 })
    return discussions.map((d: any) => ({
      id: d._id,
      title: d.title ?? '',
      author: d.authorId ?? 'Unknown',
      authorAvatar: '',
      replies: 0,
      lastReply: '',
      isPinned: false,
      content: d.content ?? '',
      views: 0,
      likes: 0,
      created_at: d.createdAt ? new Date(d.createdAt).toISOString() : '',
      user_id: d.authorId ?? '',
      user: { id: d.authorId ?? '', name: 'Unknown', email: '', avatar_url: null },
    }))
  } catch (error) {
    console.error('Error fetching group discussions:', error)
    return []
  }
}

async function getGroupActivities(groupId: string) {
  try {
    const activities = await convexServer.query(api.queries.activities.getGroupActivities, { groupId, limit: 20 })
    return activities.map((a: any) => ({
      id: a._id,
      type: (a.activityType ?? 'added') as any,
      bookTitle: '',
      bookAuthor: '',
      rating: undefined,
      timeAgo: '',
      views: 0,
      likes: 0,
      replies: 0,
      activity_type: a.activityType ?? 'added',
      created_at: a.createdAt ? new Date(a.createdAt).toISOString() : '',
      data: a.data ?? null,
      user_id: a.userId ?? '',
      user: { id: a.userId ?? '', name: 'Unknown', email: '', avatar_url: null },
    }))
  } catch (error) {
    console.error('Error fetching group activities:', error)
    return []
  }
}

async function getGroupFollowers(groupId: string) {
  try {
    const { followers, count } = await getFollowers(groupId, 'group', 1, 50)
    return { followers, count }
  } catch (error) {
    console.error('Error fetching group followers:', error)
    return { followers: [], count: 0 }
  }
}

function getTimeAgo(date: Date): string {
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffInSeconds < 60) return `${diffInSeconds} seconds ago`
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`
  if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)} months ago`
  return `${Math.floor(diffInSeconds / 31536000)} years ago`
}

export default async function GroupPage({ params }: GroupPageProps) {
  const { id } = await params
  const supabaseId = id

  // Special case: if id is "add", redirect to the add page
  if (id === 'add') {
    redirect('/groups/add')
  }

  try {
    console.log('Starting to fetch group data for ID:', id)

    const group = await getGroup(supabaseId)
    if (!group) {
      console.log('Group not found, redirecting to 404')
      notFound()
    }

    // Get group image URLs
    const groupImageUrl = (group as any).cover_image_url || '/placeholder.svg?height=200&width=200'
    const coverImageUrl = (group as any).cover_image_url || '/placeholder.svg?height=400&width=1200'

    // Fetch related data in parallel
    const [members, books, discussions, activities, { followers, count: followersCount }] =
      await Promise.all([
        getGroupMembers(id),
        getGroupBooks(id),
        getGroupDiscussions(id),
        getGroupActivities(id),
        getGroupFollowers(id),
      ])

    // Get current user via Convex auth
    let currentUser = null
    try {
      currentUser = await fetchQuery(api.auth.getCurrentUser, {})
    } catch (error) {
      // User not authenticated
    }

    return (
      <ClientGroupPage
        group={group}
        groupImageUrl={groupImageUrl}
        coverImageUrl={coverImageUrl}
        params={{ id }}
        followers={followers}
        followersCount={followersCount}
        members={members}
        membersCount={members.length}
        books={books}
        booksCount={books.length}
        discussions={discussions}
        activities={activities}
        currentUser={currentUser}
      />
    )
  } catch (error) {
    console.error('Error in GroupPage:', error)
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    })
    return <div>Error loading group. Please try again later.</div>
  }
}
