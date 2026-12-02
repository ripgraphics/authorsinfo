'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ReusableModal } from '@/components/ui/reusable-modal'
import { useToast } from '@/hooks/use-toast'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface PermissionsManagerProps {
  groupId: string
}

export default function PermissionsManager({ groupId }: PermissionsManagerProps) {
  const [showNewRoleDialog, setShowNewRoleDialog] = useState(false)
  const [newRoleName, setNewRoleName] = useState('')
  const [newRoleDesc, setNewRoleDesc] = useState('')
  const [newRolePerms, setNewRolePerms] = useState<Record<string, boolean>>({})
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [editingRole, setEditingRole] = useState<{
    name: string
    description: string
    permissions: Record<string, boolean>
  } | null>(null)

  const roles = useQuery(api.queries.groups.listGroupRoles, { groupId }) ?? []
  const members = useQuery(api.queries.groups.getGroupMembers, { groupId }) ?? []

  const createRole = useMutation(api.mutations.groups.createGroupRole)
  const updateRole = useMutation(api.mutations.groups.updateGroupRole)
  const deleteRole = useMutation(api.mutations.groups.deleteGroupRole)
  const updateMember = useMutation(api.mutations.groups.updateGroupMember)

  const { toast } = useToast()

  async function handleCreateRole() {
    if (!newRoleName.trim()) {
      toast({ title: 'Error', description: 'Role name is required', variant: 'destructive' })
      return
    }
    try {
      await createRole({
        groupId,
        name: newRoleName.trim(),
        description: newRoleDesc || undefined,
        permissions: Object.entries(newRolePerms)
          .filter(([, v]) => v)
          .map(([k]) => k),
      })
      setShowNewRoleDialog(false)
      setNewRoleName('')
      setNewRoleDesc('')
      setNewRolePerms({})
      toast({ title: 'Success', description: 'Role created successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to create role',
        variant: 'destructive',
      })
    }
  }

  async function handleUpdateRole() {
    if (!selectedRoleId || !editingRole) return
    try {
      await updateRole({
        groupId,
        roleId: selectedRoleId,
        name: editingRole.name.trim(),
        description: editingRole.description || undefined,
        permissions: Object.entries(editingRole.permissions)
          .filter(([, v]) => v)
          .map(([k]) => k),
      })
      toast({ title: 'Success', description: 'Role updated successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to update role',
        variant: 'destructive',
      })
    }
  }

  async function handleDeleteRole(roleId: string) {
    try {
      await deleteRole({ groupId, roleId })
      setSelectedRoleId(null)
      setEditingRole(null)
      toast({ title: 'Success', description: 'Role deleted successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to delete role',
        variant: 'destructive',
      })
    }
  }

  async function handleUpdateMemberRole(userId: string, roleId: string) {
    try {
      await updateMember({ groupId, userId, roleId })
      toast({ title: 'Success', description: 'Member role updated successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to update member role',
        variant: 'destructive',
      })
    }
  }

  const permissionsList = [
    { key: 'manageRoles', label: 'Manage Roles' },
    { key: 'manageMembers', label: 'Manage Members' },
    { key: 'manageSettings', label: 'Manage Settings' },
    { key: 'manageContent', label: 'Manage Content' },
    { key: 'viewAnalytics', label: 'View Analytics' },
    { key: 'moderateContent', label: 'Moderate Content' },
    { key: 'createContent', label: 'Create Content' },
    { key: 'editContent', label: 'Edit Content' },
    { key: 'deleteContent', label: 'Delete Content' },
    { key: 'inviteMembers', label: 'Invite Members' },
    { key: 'removeMembers', label: 'Remove Members' },
  ]

  function togglePermission(perms: Record<string, boolean>, key: string): Record<string, boolean> {
    return { ...perms, [key]: !perms[key] }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Roles & Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="roles">
            <TabsList>
              <TabsTrigger value="roles">Roles</TabsTrigger>
              <TabsTrigger value="members">Members</TabsTrigger>
            </TabsList>

            <TabsContent value="roles" className="space-y-4">
              <div className="flex justify-end">
                <Button onClick={() => setShowNewRoleDialog(true)}>Create Role</Button>
                <ReusableModal
                  open={showNewRoleDialog}
                  onOpenChange={setShowNewRoleDialog}
                  title="Create New Role"
                  footer={<Button onClick={handleCreateRole}>Create Role</Button>}
                >
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="name">Role Name</Label>
                      <Input
                        id="name"
                        value={newRoleName}
                        onChange={(e) => setNewRoleName(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="description">Description</Label>
                      <Input
                        id="description"
                        value={newRoleDesc}
                        onChange={(e) => setNewRoleDesc(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Permissions</Label>
                      {permissionsList.map(({ key, label }) => (
                        <div key={key} className="flex items-center justify-between">
                          <Label htmlFor={key}>{label}</Label>
                          <Switch
                            id={key}
                            checked={newRolePerms[key] || false}
                            onCheckedChange={() =>
                              setNewRolePerms((prev) => togglePermission(prev, key))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </ReusableModal>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="col-span-1">
                  <CardContent className="p-4">
                    <ScrollArea className="h-[500px]">
                      <div className="space-y-2">
                        {(roles as any[]).map((role) => (
                          <div
                            key={role._id}
                            className={`p-3 rounded-lg cursor-pointer transition-colors ${
                              selectedRoleId === role._id ? 'bg-primary/10' : 'hover:bg-muted'
                            }`}
                            onClick={() => {
                              setSelectedRoleId(role._id)
                              setEditingRole({
                                name: role.name ?? '',
                                description: role.description ?? '',
                                permissions: Array.isArray(role.permissions)
                                  ? (role.permissions as any[]).reduce<Record<string, boolean>>(
                                      (acc, p) => ({ ...acc, [p]: true }),
                                      {}
                                    )
                                  : ((role.permissions as any) ?? {}),
                              })
                            }}
                          >
                            <div className="font-medium">{role.name}</div>
                            <div className="text-sm text-muted-foreground">{role.description}</div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>

                <Card className="col-span-1">
                  <CardContent className="p-4">
                    {editingRole ? (
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="edit-name">Role Name</Label>
                          <Input
                            id="edit-name"
                            value={editingRole.name}
                            onChange={(e) =>
                              setEditingRole({ ...editingRole, name: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label htmlFor="edit-description">Description</Label>
                          <Input
                            id="edit-description"
                            value={editingRole.description}
                            onChange={(e) =>
                              setEditingRole({ ...editingRole, description: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Permissions</Label>
                          {permissionsList.map(({ key, label }) => (
                            <div key={key} className="flex items-center justify-between">
                              <Label htmlFor={`edit-${key}`}>{label}</Label>
                              <Switch
                                id={`edit-${key}`}
                                checked={editingRole.permissions[key] || false}
                                onCheckedChange={() =>
                                  setEditingRole({
                                    ...editingRole,
                                    permissions: togglePermission(editingRole.permissions, key),
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-between">
                          <Button
                            variant="destructive"
                            onClick={() => handleDeleteRole(selectedRoleId!)}
                          >
                            Delete Role
                          </Button>
                          <Button onClick={handleUpdateRole}>Save Changes</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        Select a role to edit
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="members">
              <Card>
                <CardContent className="p-4">
                  <ScrollArea className="h-[500px]">
                    <div className="space-y-4">
                      {members.map((member) => (
                        <div
                          key={member.userId}
                          className="flex items-center justify-between p-3 border rounded-lg"
                        >
                          <div>
                            <div className="font-medium">{member.user?.name ?? 'Unknown User'}</div>
                            <div className="text-sm text-muted-foreground">
                              {member.user?.email ?? ''}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <select
                              className="border rounded-sm p-1"
                              value=""
                              onChange={(e) =>
                                handleUpdateMemberRole(member.userId, e.target.value)
                              }
                            >
                              {(roles as any[]).map((role) => (
                                <option key={role._id} value={role._id}>
                                  {role.name}
                                </option>
                              ))}
                            </select>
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
