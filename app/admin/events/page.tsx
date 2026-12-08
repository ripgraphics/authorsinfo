import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import AdminEventsBulkUI from './client'

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams?: Promise<{ status?: string; search?: string; creator?: string; page?: string }>
}) {
  const params = await (searchParams ||
    Promise.resolve({} as { status?: string; search?: string; creator?: string; page?: string }))
  // Pagination
  const page = parseInt(params?.page || '1', 10)
  const limit = 20
  const offset = (page - 1) * limit

  // Fetch all events using Convex query
  const allEvents = await fetchQuery(api.queries.events.listEvents, {})

  // Filter and paginate client-side
  const status = params?.status || ''
  const search = params?.search || ''
  const creator = params?.creator || ''

  let filteredEvents = allEvents
  if (status) {
    filteredEvents = filteredEvents.filter((e: any) => e.status === status)
  }
  if (search) {
    filteredEvents = filteredEvents.filter((e: any) =>
      e.title?.toLowerCase().includes(search.toLowerCase())
    )
  }
  if (creator) {
    filteredEvents = filteredEvents.filter((e: any) => e.created_by === creator)
  }

  const totalCount = filteredEvents.length
  const events = filteredEvents.slice(offset, offset + limit)

  // Get unique creators for filter
  const creators = Array.from(new Set((events || []).map((e: any) => e.created_by))).filter(Boolean)

  // Bulk actions and selection state will be handled in a client component
  return (
    <AdminEventsBulkUI
      events={events || []}
      creators={creators}
      status={status}
      search={search}
      creator={creator}
      page={page}
      limit={limit}
      totalCount={totalCount}
      userMap={{}}
    />
  )
}
