'use client'

import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

// Import sub-components (now Convex-enabled)
import GroupAnalytics from './GroupAnalytics'
import ContentModeration from './ContentModeration'
import AuditLog from './AuditLog'
import PermissionsManager from './PermissionsManager'
import GroupSettings from './GroupSettings'
import MemberManagement from './MemberManagement'

interface EnterpriseGroupDashboardProps {
  groupId: string
  userRole: string
  permissions: {
    manageRoles: boolean
    manageMembers: boolean
    manageSettings: boolean
    manageContent: boolean
    viewAnalytics: boolean
    moderateContent: boolean
  }
}

export default function EnterpriseGroupDashboard({
  groupId,
  userRole,
  permissions,
}: EnterpriseGroupDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview')
  const group = useQuery(api.queries.groups.getGroup, { id: groupId })
  const analytics = useQuery(api.queries.groups.listGroupAnalytics, { groupId }) ?? []

  const { toast } = useToast()

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Enterprise Group Dashboard</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-7 w-full">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              {permissions.viewAnalytics && <TabsTrigger value="analytics">Analytics</TabsTrigger>}
              {permissions.moderateContent && (
                <TabsTrigger value="moderation">Moderation</TabsTrigger>
              )}
              <TabsTrigger value="audit">Audit Log</TabsTrigger>
              {permissions.manageRoles && (
                <TabsTrigger value="permissions">Permissions</TabsTrigger>
              )}
              {permissions.manageSettings && <TabsTrigger value="settings">Settings</TabsTrigger>}
              {permissions.manageMembers && <TabsTrigger value="members">Members</TabsTrigger>}
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Members</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {group?.memberCount || analytics[analytics.length - 1]?.total_members || 0}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {analytics[analytics.length - 1]?.new_members || 0} new this week
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Active Members</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analytics[analytics.length - 1]?.active_members || 0}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {Math.round(
                        ((analytics[analytics.length - 1]?.active_members || 0) /
                          (group?.memberCount ||
                            analytics[analytics.length - 1]?.total_members ||
                            1)) *
                          100
                      )}
                      % engagement rate
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Content</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analytics[analytics.length - 1]?.total_content || 0}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {analytics[analytics.length - 1]?.new_content || 0} new this week
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {permissions.manageMembers && (
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => setActiveTab('members')}
                      >
                        Manage Members
                      </Button>
                    )}
                    {permissions.moderateContent && (
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => setActiveTab('moderation')}
                      >
                        Review Content
                      </Button>
                    )}
                    {permissions.manageSettings && (
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => setActiveTab('settings')}
                      >
                        Group Settings
                      </Button>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AuditLog groupId={groupId} limit={5} className="h-[200px] overflow-auto" />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {permissions.viewAnalytics && (
              <TabsContent value="analytics">
                <GroupAnalytics groupId={groupId} />
              </TabsContent>
            )}

            {permissions.moderateContent && (
              <TabsContent value="moderation">
                <ContentModeration groupId={groupId} userRole={userRole} />
              </TabsContent>
            )}

            <TabsContent value="audit">
              <AuditLog groupId={groupId} />
            </TabsContent>

            {permissions.manageRoles && (
              <TabsContent value="permissions">
                <PermissionsManager groupId={groupId} />
              </TabsContent>
            )}

            {permissions.manageSettings && (
              <TabsContent value="settings">
                <GroupSettings groupId={groupId} userRole={userRole} />
              </TabsContent>
            )}

            {permissions.manageMembers && (
              <TabsContent value="members">
                <MemberManagement groupId={groupId} userRole={userRole} />
              </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
