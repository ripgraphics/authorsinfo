'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { format } from 'date-fns'
import { Calendar as CalendarIcon } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'

interface GroupAnalyticsProps {
  groupId: string
}

type GroupMetric = {
  date: string
  total_members?: number | null
  active_members?: number | null
  new_members?: number | null
  total_content?: number | null
  new_content?: number | null
  engagement_metrics?: { total_interactions?: number | null } | null
}

export default function GroupAnalytics({ groupId }: GroupAnalyticsProps) {
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    to: new Date(),
  })
  const [selectedMetric, setSelectedMetric] = useState('members')

  const metrics =
    useQuery(api.queries.groups.listGroupAnalytics, {
      groupId,
      startDate: dateRange.from.toISOString(),
      endDate: dateRange.to.toISOString(),
    }) ?? []

  const { toast } = useToast()

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Group Analytics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-4 mb-6">
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select metric" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="members">Member Growth</SelectItem>
                <SelectItem value="content">Content Growth</SelectItem>
                <SelectItem value="engagement">Engagement Metrics</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[240px] justify-start text-left font-normal">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(dateRange.from, 'LLL dd, y')} - {format(dateRange.to, 'LLL dd, y')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  defaultMonth={dateRange.from}
                  selected={{ from: dateRange.from, to: dateRange.to }}
                  onSelect={(range) => {
                    if (range?.from && range?.to) {
                      setDateRange({ from: range.from, to: range.to })
                    }
                  }}
                  numberOfMonths={2}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Total Members</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(metrics as any[])[metrics.length - 1]?.total_members || 0}
                </div>
                <div className="text-sm text-muted-foreground">
                  {(metrics as any[])[metrics.length - 1]?.new_members || 0} new in selected period
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Engagement Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(() => {
                    const last = (metrics as any[])[metrics.length - 1]
                    if (!last?.total_members) return 0
                    return Math.round(((last.active_members ?? 0) / last.total_members) * 100)
                  })()}
                  %
                </div>
                <div className="text-sm text-muted-foreground">Based on active members</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Content Growth</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(metrics as any[])[metrics.length - 1]?.total_content || 0}
                </div>
                <div className="text-sm text-muted-foreground">
                  {(metrics as any[])[metrics.length - 1]?.new_content || 0} new in selected period
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 text-sm text-muted-foreground text-center">
            Showing analytics for {metrics.length} day(s) of data
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
