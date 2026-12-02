'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface GroupSettingsProps {
  groupId: string
  userRole: string
}

export default function GroupSettings({ groupId, userRole }: GroupSettingsProps) {
  const [localName, setLocalName] = useState('')
  const [localDescription, setLocalDescription] = useState('')
  const [localIsPrivate, setLocalIsPrivate] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const group = useQuery(api.queries.groups.getGroup, { id: groupId })

  const updateGroup = useMutation(api.mutations.groups.updateGroup)

  const { toast } = useToast()

  // Guard: show loading or error state
  if (!group) {
    return (
      <Alert>
        <AlertDescription>Failed to load group settings</AlertDescription>
      </Alert>
    )
  }

  // Sync local state when group changes
  const safeGroup = group as any
  if (
    safeGroup.name !== localName ||
    safeGroup.description !== localDescription ||
    safeGroup.isPrivate !== localIsPrivate
  ) {
    setLocalName(safeGroup.name ?? '')
    setLocalDescription(safeGroup.description ?? '')
    setLocalIsPrivate(!!safeGroup.isPrivate)
  }

  async function handleSaveSettings() {
    setSaving(true)
    try {
      await updateGroup({
        groupId,
        name: localName,
        description: localDescription || undefined,
        isPrivate: localIsPrivate,
      })
      setIsDirty(false)
      toast({ title: 'Success', description: 'Settings saved successfully' })
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message ?? 'Failed to save settings',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (!group) {
    return (
      <Alert>
        <AlertDescription>Failed to load group settings</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Group Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="general">
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4">
              <div>
                <Label htmlFor="name">Group Name</Label>
                <Input
                  id="name"
                  value={localName}
                  onChange={(e) => {
                    setLocalName(e.target.value)
                    setIsDirty(true)
                  }}
                />
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={localDescription}
                  onChange={(e) => {
                    setLocalDescription(e.target.value)
                    setIsDirty(true)
                  }}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="privacy">Privacy</Label>
                  <p className="text-sm text-muted-foreground">
                    {localIsPrivate
                      ? 'Private — only members can see this group'
                      : 'Public — anyone can find this group'}
                  </p>
                </div>
                <Switch
                  id="privacy"
                  checked={localIsPrivate}
                  onCheckedChange={(checked) => {
                    setLocalIsPrivate(checked)
                    setIsDirty(true)
                  }}
                />
              </div>
            </TabsContent>
          </Tabs>

          {isDirty && (
            <div className="mt-6 flex justify-end">
              <Button onClick={handleSaveSettings} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
