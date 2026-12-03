'use client'

import { useState } from 'react'
import { useQuery } from 'convex/react'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { ReusableModal } from '@/components/ui/reusable-modal'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { format } from 'date-fns'

interface PermissionsManagerProps {
  groupId: string
}

const DEFAULT_PERMISSIONS = [
  'view_content',
  'create_content',
  'edit_content',
  'delete_content',
  'invite_members',
  'remove_members',
  'manage_roles',
  'manage_settings',
  'view_analytics',
  'moderate_content',
  'manage_integrations',
]

export function PermissionsManager({ groupId }: PermissionsManagerProps) {
  const roles = useQuery(api.queries.groups.listGroupRoles, { groupId }) ?? []
  const createRole = useMutation(api.mutations.groups.createGroupRole)
  const updateRole = useMutation(api.mutations.groups.updateGroupRole)
  const deleteRole = useMutation(api.mutations.groups.deleteGroupRole)

  const [editingRole, setEditingRole] = useState<any>(null)
  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    permissions: [] as string[],
  })
  const [showNewRoleDialog, setShowNewRoleDialog] = useState(false)
  const [saving, setSaving] = useState(false)

  const handleCreateRole = async () => {
    try {
      setSaving(true)
      await createRole({
        groupId,
        name: newRole.name,
        description: newRole.description || undefined,
        permissions: newRole.permissions.length > 0 ? newRole.permissions : undefined,
        isDefault: false,
      })
      setShowNewRoleDialog(false)
      setNewRole({ name: '', description: '', permissions: [] })
    } catch (error) {
      console.error('Error creating role:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateRole = async () => {
    if (!editingRole) return

    try {
      setSaving(true)
      await updateRole({
        groupId,
        roleId: editingRole._id || editingRole.id,
        name: editingRole.name,
        description: editingRole.description || undefined,
        permissions: editingRole.permissions?.length > 0 ? editingRole.permissions : undefined,
      })
      setEditingRole(null)
    } catch (error) {
      console.error('Error updating role:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRole = async (roleId: string) => {
    try {
      await deleteRole({ groupId, roleId })
    } catch (error) {
      console.error('Error deleting role:', error)
    }
  }

  const columns = [
    {
      header: 'Role Name',
      accessorKey: 'name',
      cell: ({ row }: { row: { original: any } }) => (
        <div>
          <div className="font-semibold">{row.original.name}</div>
          <div className="text-sm text-muted-foreground">{row.original.description}</div>
        </div>
      ),
    },
    {
      header: 'Permissions',
      cell: ({ row }: { row: { original: any } }) => (
        <div className="flex flex-wrap gap-1">
          {(row.original.permissions ?? []).map((permission: string) => (
            <Badge key={permission} variant="secondary">
              {permission}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      header: 'Type',
      cell: ({ row }: { row: { original: any } }) => (
        <Badge variant={row.original.is_custom ? 'outline' : 'default'}>
          {row.original.is_custom ? 'Custom' : 'Default'}
        </Badge>
      ),
    },
    {
      header: 'Last Updated',
      accessorKey: 'updated_at',
      cell: ({ row }: { row: { original: any } }) =>
        format(new Date(row.original.updated_at), 'MMM d, yyyy HH:mm'),
    },
    {
      header: 'Actions',
      cell: ({ row }: { row: { original: any } }) => (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditingRole(row.original)}>
            Edit
          </Button>
          {row.original.is_custom && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => handleDeleteRole(row.original._id || row.original.id)}
            >
              Delete
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Role Management</h2>
        <Button onClick={() => setShowNewRoleDialog(true)} disabled={saving}>
          Create New Role
        </Button>
        <ReusableModal
          open={showNewRoleDialog}
          onOpenChange={setShowNewRoleDialog}
          title="Create New Role"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" onClick={() => setShowNewRoleDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateRole} disabled={saving}>
                {saving ? 'Creating...' : 'Create Role'}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={newRole.name}
                onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                placeholder="Enter role name"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Input
                value={newRole.description}
                onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                placeholder="Enter role description"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Permissions</label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {DEFAULT_PERMISSIONS.map((permission) => (
                  <div key={permission} className="flex items-center space-x-2">
                    <Checkbox
                      checked={newRole.permissions.includes(permission)}
                      onCheckedChange={(checked) => {
                        setNewRole({
                          ...newRole,
                          permissions: checked
                            ? [...newRole.permissions, permission]
                            : newRole.permissions.filter((p) => p !== permission),
                        })
                      }}
                    />
                    <label className="text-sm">{permission}</label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ReusableModal>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Roles & Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column, index) => (
                    <TableHead key={index}>{column.header}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center">
                      No roles found.
                    </TableCell>
                  </TableRow>
                ) : (
                  roles.map((role, index) => (
                    <TableRow key={(role as any)._id || (role as any).id || index}>
                      {columns.map((column, colIndex) => (
                        <TableCell key={colIndex}>
                          {column.cell
                            ? column.cell({
                                row: {
                                  original: {
                                    ...(role as any),
                                    _id: (role as any)._id ?? (role as any).id,
                                  },
                                },
                              })
                            : ((role as any)[column.accessorKey ?? ''] ?? '')}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ReusableModal
        open={!!editingRole}
        onOpenChange={(open) => !open && setEditingRole(null)}
        title="Edit Role"
        footer={
          editingRole ? (
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" onClick={() => setEditingRole(null)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateRole} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {editingRole && (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={editingRole.name}
                onChange={(e) =>
                  setEditingRole((prev: any) =>
                    prev ? { ...prev, name: e.target.value } : null
                  )
                }
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Input
                value={editingRole.description}
                onChange={(e) =>
                  setEditingRole((prev: any) =>
                    prev ? { ...prev, description: e.target.value } : null
                  )
                }
              />
            </div>
            <div>
              <label className="text-sm font-medium">Permissions</label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {DEFAULT_PERMISSIONS.map((permission) => (
                  <div key={permission} className="flex items-center space-x-2">
                    <Checkbox
                      checked={editingRole.permissions?.includes(permission) ?? false}
                      onCheckedChange={(checked) => {
                        setEditingRole({
                          ...editingRole,
                          permissions: checked
                            ? [...(editingRole.permissions ?? []), permission]
                            : (editingRole.permissions ?? []).filter((p: string) => p !== permission),
                        })
                      }}
                    />
                    <label className="text-sm">{permission}</label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </ReusableModal>
    </div>
  )
}
