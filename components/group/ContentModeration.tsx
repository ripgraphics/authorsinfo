'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface ContentModerationProps {
  groupId: string
  userRole: string
}

export default function ContentModeration({ groupId, userRole }: ContentModerationProps) {
  const [selectedStatus, setSelectedStatus] = useState<string>('pending')
  const [selectedItem, setSelectedItem] = useState<any>(null)
  const [resolutionNotes, setResolutionNotes] = useState('')

  const logs =
    useQuery(api.queries.groups.listContentModerationLogs, { groupId, status: selectedStatus }) ??
    []
  const updateModeration = useMutation(api.mutations.groups.updateContentModeration)

  const { toast } = useToast()

  async function handleModeration(item: any, newStatus: string) {
    try {
      await updateModeration({
        logId: item._id,
        status: newStatus,
        resolutionNotes: resolutionNotes || undefined,
      })
      toast({ title: 'Success', description: `Content has been ${newStatus}` })
      setSelectedItem(null)
      setResolutionNotes('')
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to update content status',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Content Moderation</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedStatus} onValueChange={setSelectedStatus}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="flagged">Flagged</TabsTrigger>
              <TabsTrigger value="approved">Approved</TabsTrigger>
              <TabsTrigger value="rejected">Rejected</TabsTrigger>
            </TabsList>

            <div className="mt-6">
              {logs.length === 0 ? (
                <Alert>
                  <AlertDescription>No {selectedStatus} content to review.</AlertDescription>
                </Alert>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ScrollArea className="h-[600px] border rounded-lg p-4">
                    <div className="space-y-4">
                      {logs.map((item: any) => (
                        <Card
                          key={item._id}
                          className={`cursor-pointer transition-colors ${
                            selectedItem?._id === item._id ? 'border-primary' : 'hover:border-muted'
                          }`}
                          onClick={() => setSelectedItem(item)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <Badge>{item.contentType || item.content_type || 'content'}</Badge>
                              <span className="text-sm text-muted-foreground">
                                {item.createdAt
                                  ? new Date(item.createdAt).toLocaleDateString()
                                  : item.created_at
                                    ? new Date(item.created_at).toLocaleDateString()
                                    : ''}
                              </span>
                            </div>
                            <div className="mt-2">
                              <p className="font-medium">Reason: {item.reason}</p>
                              {item.aiScore !== undefined && (
                                <div className="mt-2">
                                  <Badge variant={item.aiScore > 0.7 ? 'destructive' : 'secondary'}>
                                    AI Score: {(item.aiScore * 100).toFixed(1)}%
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>

                  <div className="space-y-6">
                    {selectedItem ? (
                      <>
                        <div>
                          <h4 className="font-medium">Details</h4>
                          <p className="text-sm text-muted-foreground">
                            Type: {selectedItem.contentType || selectedItem.content_type}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Reason: {selectedItem.reason}
                          </p>
                          {selectedItem.resolutionNotes && (
                            <p className="text-sm mt-2">
                              <strong>Notes:</strong> {selectedItem.resolutionNotes}
                            </p>
                          )}
                        </div>

                        {selectedItem.status === 'pending' && (
                          <div className="space-y-2">
                            <textarea
                              className="w-full border rounded p-2 text-sm"
                              placeholder="Add resolution notes..."
                              value={resolutionNotes}
                              onChange={(e) => setResolutionNotes(e.target.value)}
                              rows={3}
                            />
                            <div className="flex space-x-2">
                              <Button
                                onClick={() => handleModeration(selectedItem, 'approved')}
                                className="flex-1"
                              >
                                Approve
                              </Button>
                              <Button
                                onClick={() => handleModeration(selectedItem, 'rejected')}
                                variant="destructive"
                                className="flex-1"
                              >
                                Reject
                              </Button>
                              <Button
                                onClick={() => handleModeration(selectedItem, 'flagged')}
                                variant="outline"
                                className="flex-1"
                              >
                                Flag
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        Select an item to review
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
