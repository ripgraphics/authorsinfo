import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export interface FollowTargetTypeData {
  id: string
  name: string
  description: string | null
}

/**
 * Presentational follow-target-type grid. Data (the target types) is owned by
 * the caller — typically a Convex `listFollowTargetTypes` query — and passed
 * in via props. No internal data fetching (prop-driven by convention).
 */
export function FollowTargetTypes({
  types,
  loading = false,
  error,
}: {
  types: FollowTargetTypeData[]
  loading?: boolean
  error?: string | null
}) {
  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-3/4" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive">
        <p>Error loading follow target types: {error}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {types.map((type) => (
        <Card key={type.id}>
          <CardHeader>
            <CardTitle className="capitalize">{type.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription>{type.description}</CardDescription>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
