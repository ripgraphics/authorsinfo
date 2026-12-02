'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ReusableModal } from '@/components/ui/reusable-modal'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface MemberManagementProps {
  groupId: string
  userRole: string
}

export default function MemberManagement({ groupId, userRole }: MemberManagementProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMember, setSelectedMember] = useState<{
    userId: string
    status: string
    joinedAt?: string
  } | null>(null)
  const [showInviteDialog, setShowInviteDialog] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'banned'>('all')

  const members = useQuery(api.queries.groups.getGroupMembers, { groupId }) ?? []
  const roles = useQuery(api.queries.groups.listGroupRoles, { groupId }) ?? []
  const invitations = useQuery(api.queries.groups.getGroupInvitations, { groupId }) ?? []

  const createInvitation = useMutation(api.mutations.groups.createGroupInvitation)
  const updateMember = useMutation(api.mutations.groups.updateGroupMember)
  const removeMember = useMutation(api.mutations.groups.removeGroupMember)
  const cancelInvitation = useMutation(api.mutations.groups.cancelGroupInvitation)

  const { toast } = useToast()

  async function handleInviteMember() {
    try {
      await createInvitation({
        groupId,
        inviteeEmail: inviteEmail || undefined,
        roleId: inviteRole || undefined,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      setShowInviteDialog(false)
      setInviteEmail('')
      setInviteRole('')
      toast({ title: 'Success', description: 'Invitation sent successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to send invitation',
        variant: 'destructive',
      })
    }
  }

  async function handleUpdateMemberStatus(
    userId: string,
    status: 'active' | 'suspended' | 'banned'
  ) {
    try {
      await updateMember({ groupId, userId, status })
      setSelectedMember((prev) => (prev ? { ...prev, status } : null))
      toast({ title: 'Success', description: `Member ${status}ed successfully` })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to update member status',
        variant: 'destructive',
      })
    }
  }

  async function handleRemoveMember(userId: string) {
    try {
      await removeMember({ groupId, userId })
      setSelectedMember(null)
      toast({ title: 'Success', description: 'Member removed successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to remove member',
        variant: 'destructive',
      })
    }
  }

  async function handleCancelInvitation(invitationId: string) {
    try {
      await cancelInvitation({ invitationId })
      toast({ title: 'Success', description: 'Invitation cancelled successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to cancel invitation',
        variant: 'destructive',
      })
    }
  }

  const filteredMembers = members.filter((member) => {
    const matchesSearch =
      (member.user?.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (member.user?.email ?? '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesFilter = filter === 'all' || member.status === filter
    return matchesSearch && matchesFilter
  })

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Member Management</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="members">
            <TabsList>
              <TabsTrigger value="members">Members</TabsTrigger>
              <TabsTrigger value="invitations">Invitations</TabsTrigger>
            </TabsList>

            <TabsContent value="members" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search members..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-[300px]"
                  />
                  <Select value={filter} onValueChange={(value: any) => setFilter(value)}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                      <SelectItem value="banned">Banned</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={() => setShowInviteDialog(true)}>Invite Member</Button>
                <ReusableModal
                  open={showInviteDialog}
                  onOpenChange={setShowInviteDialog}
                  title="Invite New Member"
                  footer={
                    <Button onClick={handleInviteMember} disabled={!inviteEmail || !inviteRole}>
                      Send Invitation
                    </Button>
                  }
                >
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="role">Role</Label>
                      <Select value={inviteRole} onValueChange={setInviteRole}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </ReusableModal>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="col-span-1">
                  <CardContent className="p-4">
                    <ScrollArea className="h-[500px]">
                      <div className="space-y-2">
                        {filteredMembers.map((member) => (
                          <div
                            key={member.userId}
                            className={`p-3 rounded-lg cursor-pointer transition-colors ${
                              selectedMember?.userId === member.userId
                                ? 'bg-primary/10'
                                : 'hover:bg-muted'
                            }`}
                            onClick={() => setSelectedMember(member)}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-medium">
                                  {member.user?.name ?? 'Unknown User'}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {member.user?.email ?? ''}
                                </div>
                              </div>
                              <Badge
                                variant={member.status === 'active' ? 'default' : 'destructive'}
                              >
                                {member.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>

                <Card className="col-span-1">
                  <CardContent className="p-4">
                    {selectedMember ? (
                      <div className="space-y-4">
                        <div>
                          <Label>Status</Label>
                          <Select
                            value={selectedMember.status}
                            onValueChange={(value: 'active' | 'suspended' | 'banned') =>
                              handleUpdateMemberStatus(selectedMember.userId, value)
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="suspended">Suspended</SelectItem>
                              <SelectItem value="banned">Banned</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <Label>Member Since</Label>
                          <div className="text-sm text-muted-foreground">
                            {selectedMember.joinedAt
                              ? new Date(selectedMember.joinedAt).toLocaleDateString()
                              : 'N/A'}
                          </div>
                        </div>

                        <Button
                          variant="destructive"
                          onClick={() => handleRemoveMember(selectedMember.userId)}
                        >
                          Remove Member
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        Select a member to manage
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="invitations">
              <Card>
                <CardContent className="p-4">
                  <ScrollArea className="h-[500px]">
                    <div className="space-y-4">
                      {invitations.map((invitation: any) => (
                        <div
                          key={invitation._id}
                          className="flex items-center justify-between p-3 border rounded-lg"
                        >
                          <div>
                            <div className="font-medium">
                              {invitation.inviteeEmail || invitation.inviteeUserId || 'Unknown'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Role:{' '}
                              {(roles as any[]).find((r: any) => r._id === invitation.roleId)
                                ?.name ??
                                invitation.roleId ??
                                'N/A'}
                            </div>
                            {invitation.expiresAt && (
                              <div className="text-sm text-muted-foreground">
                                Expires: {new Date(invitation.expiresAt).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge
                              variant={invitation.status === 'pending' ? 'default' : 'secondary'}
                            >
                              {invitation.status}
                            </Badge>
                            {invitation.status === 'pending' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCancelInvitation(invitation._id)}
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
