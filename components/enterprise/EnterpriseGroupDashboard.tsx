'use client'

import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useAuth } from '@/hooks/useAuth'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'

// Import enterprise components
import GroupAnalytics from '../group/GroupAnalytics'
import ContentModeration from '../group/ContentModeration'
import AuditLog from '../group/AuditLog'
import PermissionsManager from '../group/PermissionsManager'
import GroupSettings from '../group/GroupSettings'
import MemberManagement from '../group/MemberManagement'

interface EnterpriseGroupDashboardProps {
  groupId: string
}

export default function EnterpriseGroupDashboard({ groupId }: EnterpriseGroupDashboardProps) {
  const { user } = useAuth()

  const group = useQuery(api.queries.groups.getGroup, { id: groupId }) ?? null
  const members = useQuery(api.queries.groups.getGroupMembers, { groupId }) ?? []
  const activities = useQuery(api.queries.activities.getGroupActivities, {
    groupId,
    limit: 100,
  }) ?? []
  const books = useQuery(api.queries.groups.getGroupBooks, { groupId }) ?? []

  const userRole = user?.role ?? ''

  if (group === undefined) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        Loading enterprise dashboard...
      </div>
    )
  }

  if (!group) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load group data</AlertDescription>
      </Alert>
    )
  }

  const memberCount = members.length
  const contentCount = books.length
  const activityCount = activities.length

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Members</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{memberCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Content Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{contentCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{activityCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Dashboard */}
      <Card>
        <CardContent className="p-4">
          <Tabs defaultValue="analytics" className="space-y-6">
            <TabsList>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="members">Members</TabsTrigger>
              <TabsTrigger value="moderation">Moderation</TabsTrigger>
              <TabsTrigger value="permissions">Permissions</TabsTrigger>
              <TabsTrigger value="audit">Audit Log</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>

            <TabsContent value="analytics">
              <GroupAnalytics groupId={groupId} />
            </TabsContent>

            <TabsContent value="members">
              <MemberManagement groupId={groupId} userRole={userRole} />
            </TabsContent>

            <TabsContent value="moderation">
              <ContentModeration groupId={groupId} userRole={userRole} />
            </TabsContent>

            <TabsContent value="permissions">
              <PermissionsManager groupId={groupId} />
            </TabsContent>

            <TabsContent value="audit">
              <AuditLog groupId={groupId} />
            </TabsContent>

            <TabsContent value="settings">
              <GroupSettings groupId={groupId} userRole={userRole} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
