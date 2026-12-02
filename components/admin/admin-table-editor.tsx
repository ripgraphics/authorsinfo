'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Trash, X, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useMutation, useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface AdminTableItem {
  _id: string
  id: string
  name: string
  description?: string | null
  [key: string]: any
}

interface AdminTableEditorProps {
  title: string
  tableName: string
  hasDescription?: boolean
}

export function AdminTableEditor({ title, tableName, hasDescription = true }: AdminTableEditorProps) {
  const router = useRouter()
  const { toast } = useToast()

  // Use the appropriate query based on table name
  let items: AdminTableItem[] = []
  if (tableName === 'binding_types') items = useQuery(api.queries.admin.listBindingTypes) ?? []
  else if (tableName === 'format_types') items = useQuery(api.queries.admin.listFormatTypes) ?? []
  else if (tableName === 'image_types') items = useQuery(api.queries.admin.listImageTypes) ?? []
  else if (tableName === 'book_genres') items = useQuery(api.queries.admin.listBookGenres) ?? []
  else if (tableName === 'roles') items = useQuery(api.queries.admin.listRoles) ?? []

  const addFn = tableName === 'binding_types' ? api.mutations.admin.addBindingType
    : tableName === 'format_types' ? api.mutations.admin.addFormatType
    : tableName === 'image_types' ? api.mutations.admin.addImageType
    : tableName === 'book_genres' ? api.mutations.admin.addBookGenre
    : api.mutations.admin.addRole

  const updateFn = tableName === 'binding_types' ? api.mutations.admin.updateBindingType
    : tableName === 'format_types' ? api.mutations.admin.updateFormatType
    : tableName === 'image_types' ? api.mutations.admin.updateImageType
    : tableName === 'book_genres' ? api.mutations.admin.updateBookGenre
    : api.mutations.admin.updateRole

  const deleteFn = tableName === 'binding_types' ? api.mutations.admin.deleteBindingType
    : tableName === 'format_types' ? api.mutations.admin.deleteFormatType
    : tableName === 'image_types' ? api.mutations.admin.deleteImageType
    : tableName === 'book_genres' ? api.mutations.admin.deleteBookGenre
    : api.mutations.admin.deleteRole

  const [newItemName, setNewItemName] = useState('')
  const [newItemDescription, setNewItemDescription] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingDescription, setEditingDescription] = useState('')
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const addMutation = useMutation(addFn)
  const updateMutation = useMutation(updateFn)
  const deleteMutation = useMutation(deleteFn)

  const handleAdd = async () => {
    if (!newItemName.trim()) {
      toast({ title: 'Error', description: 'Name cannot be empty', variant: 'destructive' })
      return
    }
    setIsLoading(true)
    try {
      await addMutation({ name: newItemName, description: hasDescription ? newItemDescription : undefined })
      setNewItemName('')
      setNewItemDescription('')
      setIsAddDialogOpen(false)
      toast({ title: 'Success', description: `${title} added successfully` })
      router.refresh()
    } catch (error) {
      console.error('Error adding item:', error)
      toast({ title: 'Error', description: `Failed to add ${title.toLowerCase()}`, variant: 'destructive' })
    } finally {
      setIsLoading(false)
    }
  }

  const startEditing = (item: AdminTableItem) => {
    setEditingId(item._id)
    setEditingName(item.name)
    setEditingDescription(item.description || '')
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditingName('')
    setEditingDescription('')
  }

  const handleUpdate = async (id: string) => {
    if (!editingName.trim()) {
      toast({ title: 'Error', description: 'Name cannot be empty', variant: 'destructive' })
      return
    }
    setIsLoading(true)
    try {
      await updateMutation({ id, name: editingName, description: hasDescription ? editingDescription : undefined })
      setEditingId(null)
      toast({ title: 'Success', description: `${title} updated successfully` })
      router.refresh()
    } catch (error) {
      console.error('Error updating item:', error)
      toast({ title: 'Error', description: `Failed to update ${title.toLowerCase()}`, variant: 'destructive' })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm(`Are you sure you want to delete this ${title.toLowerCase()}?`)) return
    setIsLoading(true)
    try {
      await deleteMutation({ id })
      toast({ title: 'Success', description: `${title} deleted successfully` })
      router.refresh()
    } catch (error) {
      console.error('Error deleting item:', error)
      toast({ title: 'Error', description: `Failed to delete ${title.toLowerCase()}`, variant: 'destructive' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{title} Management</h2>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add {title}
        </Button>
      </div>

      <div className="rounded-md border">
        <table className="w-full">
          <thead>
            <tr className="bg-muted/50">
              <th className="p-3 text-left font-medium">Name</th>
              {hasDescription && <th className="p-3 text-left font-medium">Description</th>}
              <th className="p-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t hover:bg-muted/50">
                <td className="p-3">
                  {editingId === item._id ? (
                    <Input value={editingName} onChange={(e) => setEditingName(e.target.value)} />
                  ) : (
                    item.name
                  )}
                </td>
                {hasDescription && (
                  <td className="p-3">
                    {editingId === item._id ? (
                      <Textarea value={editingDescription} onChange={(e) => setEditingDescription(e.target.value)} />
                    ) : (
                      item.description || '-'
                    )}
                  </td>
                )}
                <td className="p-3 text-right">
                  {editingId === item._id ? (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={cancelEditing}>
                        <X className="h-4 w-4" />
                      </Button>
                      <Button size="sm" onClick={() => handleUpdate(item._id)} disabled={isLoading}>
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => startEditing(item)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDelete(item._id)} disabled={isLoading}>
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={hasDescription ? 3 : 2} className="p-8 text-center text-muted-foreground">
                  No {title.toLowerCase()} found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New {title}</DialogTitle>
            <DialogDescription>Enter the details for the new {title.toLowerCase()}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Name *</label>
              <Input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder={`Enter ${title.toLowerCase()} name`} />
            </div>
            {hasDescription && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <Textarea value={newItemDescription} onChange={(e) => setNewItemDescription(e.target.value)} placeholder="Optional description" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={isLoading}>
              {isLoading ? 'Adding...' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
