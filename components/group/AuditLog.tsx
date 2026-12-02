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
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface AuditLogProps {
  groupId: string
  limit?: number
  className?: string
}

export default function AuditLog({ groupId, limit, className }: AuditLogProps) {
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    to: new Date(),
  })
  const [filters, setFilters] = useState({ action: '', entityType: '', userId: '' })

  const entries =
    useQuery(api.queries.groups.listAuditLog, {
      groupId,
      startDate: dateRange.from.toISOString(),
      endDate: dateRange.to.toISOString(),
      action: filters.action || undefined,
      entityType: filters.entityType || undefined,
      limit: limit || undefined,
    }) ?? []

  const { toast } = useToast()

  function getActionColor(action: string): string {
    switch (action.toLowerCase()) {
      case 'create':
        return 'bg-green-500'
      case 'update':
        return 'bg-blue-500'
      case 'delete':
        return 'bg-red-500'
      case 'invite':
        return 'bg-purple-500'
      case 'join':
        return 'bg-teal-500'
      case 'leave':
        return 'bg-orange-500'
      default:
        return 'bg-gray-500'
    }
  }

  function formatChanges(oldValues: any, newValues: any) {
    const changes: string[] = []
    const allKeys = new Set([...Object.keys(oldValues || {}), ...Object.keys(newValues || {})])
    allKeys.forEach((key) => {
      const oldValue = oldValues?.[key]
      const newValue = newValues?.[key]
      if (oldValue !== newValue) {
        if (oldValue === undefined) changes.push(`Added ${key}: ${JSON.stringify(newValue)}`)
        else if (newValue === undefined) changes.push(`Removed ${key}`)
        else
          changes.push(`Changed ${key}: ${JSON.stringify(oldValue)} → ${JSON.stringify(newValue)}`)
      }
    })
    return changes
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
      </CardHeader>
      <CardContent>
        {!limit && (
          <div className="flex flex-wrap gap-4 mb-6">
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                onClick={() => {
                  const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                  const to = new Date()
                  setDateRange({ from, to })
                }}
              >
                {dateRange.from.toLocaleDateString()} - {dateRange.to.toLocaleDateString()}
              </Button>

              <Select
                value={filters.action}
                onValueChange={(v) => setFilters((prev) => ({ ...prev, action: v }))}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="create">Create</SelectItem>
                  <SelectItem value="update">Update</SelectItem>
                  <SelectItem value="delete">Delete</SelectItem>
                  <SelectItem value="invite">Invite</SelectItem>
                  <SelectItem value="join">Join</SelectItem>
                  <SelectItem value="leave">Leave</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={filters.entityType}
                onValueChange={(v) => setFilters((prev) => ({ ...prev, entityType: v }))}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Entity Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="role">Role</SelectItem>
                  <SelectItem value="setting">Setting</SelectItem>
                  <SelectItem value="content">Content</SelectItem>
                </SelectContent>
              </Select>

              <Input
                placeholder="User ID"
                value={filters.userId}
                onChange={(e) => setFilters((prev) => ({ ...prev, userId: e.target.value }))}
                className="w-[200px]"
              />
            </div>
          </div>
        )}

        <ScrollArea className={limit ? 'h-full' : 'h-[500px]'}>
          <div className="space-y-4">
            {entries.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">
                No audit log entries found
              </div>
            ) : (
              entries.map((entry: any) => (
                <div key={entry._id} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Badge className={getActionColor(entry.action)}>{entry.action}</Badge>
                      <Badge variant="outline">{entry.entityType || entry.entity_type}</Badge>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {entry.createdAt
                        ? new Date(entry.createdAt).toLocaleString()
                        : entry.created_at
                          ? new Date(entry.created_at).toLocaleString()
                          : ''}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm">
                      <span className="font-medium">{entry.userId || 'Unknown User'}</span>
                    </p>
                  </div>
                  {(entry.oldValues || entry.newValues || entry.old_values || entry.new_values) && (
                    <div className="text-sm space-y-1">
                      {formatChanges(
                        entry.oldValues || entry.old_values,
                        entry.newValues || entry.new_values
                      ).map((change, i) => (
                        <p key={i} className="text-muted-foreground">
                          {change}
                        </p>
                      ))}
                    </div>
                  )}
                  {entry.metadata && (
                    <div className="text-sm">
                      <p className="text-muted-foreground">
                        Additional Info:{' '}
                        {typeof entry.metadata === 'string'
                          ? entry.metadata
                          : JSON.stringify(entry.metadata)}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
