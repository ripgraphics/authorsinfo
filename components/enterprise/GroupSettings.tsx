'use client'

import { useState } from 'react'
import { useQuery } from 'convex/react'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface GroupSettingsProps {
  groupId: string
}

export function GroupSettings({ groupId }: GroupSettingsProps) {
  const group = useQuery(api.queries.groups.getGroup, { id: groupId }) ?? null
  const updateGroup = useMutation(api.mutations.groups.updateGroup)
  const updateGroupSettings = useMutation(api.mutations.groups.updateGroupSettings)

  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState('general')

  // Local form state initialized from Convex data
  const [name, setName] = useState(group?.name ?? '')
  const [description, setDescription] = useState((group as any)?.description ?? '')
  const [guidelines, setGuidelines] = useState((group as any)?.guidelines ?? '')
  const [visibility, setVisibility] = useState<'public' | 'private' | 'secret'>(
    (group as any)?.isPrivate ? 'private' : 'public'
  )
  const [maxMembers, setMaxMembers] = useState<number | null>((group as any)?.max_members ?? null)
  const [category, setCategory] = useState((group as any)?.category ?? '')
  const [allowMemberInvites, setAllowMemberInvites] = useState(true)
  const [requireApproval, setRequireApproval] = useState(false)

  const [contentModerationEnabled, setContentModerationEnabled] = useState(false)
  const [autoModerate, setAutoModerate] = useState(false)
  const [toxicityThreshold, setToxicityThreshold] = useState(0.5)
  const [bannedKeywords, setBannedKeywords] = useState<string[]>([])

  const [newMembersNotif, setNewMembersNotif] = useState(true)
  const [newContentNotif, setNewContentNotif] = useState(true)
  const [reportsNotif, setReportsNotif] = useState(true)
  const [analyticsNotif, setAnalyticsNotif] = useState(true)

  const [primaryColor, setPrimaryColor] = useState('#3b82f6')
  const [logoUrl, setLogoUrl] = useState((group as any)?.settings?.branding?.logo_url ?? '')
  const [bannerUrl, setBannerUrl] = useState((group as any)?.settings?.branding?.banner_url ?? '')

  const [slackWebhook, setSlackWebhook] = useState((group as any)?.settings?.integrations?.slack_webhook ?? '')
  const [discordWebhook, setDiscordWebhook] = useState((group as any)?.settings?.integrations?.discord_webhook ?? '')
  const [emailNotifications, setEmailNotifications] = useState(true)

  const handleSave = async () => {
    try {
      setSaving(true)
      await Promise.all([
        updateGroup({
          groupId,
          name,
          description,
          category,
          isPrivate: visibility === 'private',
          isDiscoverable: visibility !== 'secret',
          settings: {
            allow_member_invites: allowMemberInvites,
            require_approval: requireApproval,
            content_moderation: {
              enabled: contentModerationEnabled,
              auto_moderate: autoModerate,
              toxicity_threshold: toxicityThreshold,
              banned_keywords: bannedKeywords,
            },
            notifications: {
              new_members: newMembersNotif,
              new_content: newContentNotif,
              reports: reportsNotif,
              analytics: analyticsNotif,
            },
            branding: {
              primary_color: primaryColor,
              logo_url: logoUrl,
              banner_url: bannerUrl,
            },
            integrations: {
              slack_webhook: slackWebhook || undefined,
              discord_webhook: discordWebhook || undefined,
              email_notifications: emailNotifications,
            },
          },
        }),
        updateGroupSettings({
          groupId,
          settings: {
            allow_member_invites: allowMemberInvites,
            require_approval: requireApproval,
            content_moderation: {
              enabled: contentModerationEnabled,
              auto_moderate: autoModerate,
              toxicity_threshold: toxicityThreshold,
              banned_keywords: bannedKeywords,
            },
            notifications: {
              new_members: newMembersNotif,
              new_content: newContentNotif,
              reports: reportsNotif,
              analytics: analyticsNotif,
            },
            branding: {
              primary_color: primaryColor,
              logo_url: logoUrl,
              banner_url: bannerUrl,
            },
            integrations: {
              slack_webhook: slackWebhook || undefined,
              discord_webhook: discordWebhook || undefined,
              email_notifications: emailNotifications,
            },
          },
        }),
      ])
    } catch (error) {
      console.error('Error saving group settings:', error)
    } finally {
      setSaving(false)
    }
  }

  if (!group) {
    return <div className="p-4 text-muted-foreground">Loading group settings...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Group Settings</h2>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="moderation">Moderation</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>General Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Group Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
              </div>
              <div>
                <label className="text-sm font-medium">Guidelines</label>
                <Textarea value={guidelines} onChange={(e) => setGuidelines(e.target.value)} rows={4} />
              </div>
              <div>
                <label className="text-sm font-medium">Visibility</label>
                <Select value={visibility} onValueChange={(v) => setVisibility(v as 'public' | 'private' | 'secret')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Public</SelectItem>
                    <SelectItem value="private">Private</SelectItem>
                    <SelectItem value="secret">Secret</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Allow Member Invites</label>
                <Switch checked={allowMemberInvites} onCheckedChange={setAllowMemberInvites} />
              </div>
              <div>
                <label className="text-sm font-medium">Require Approval</label>
                <Switch checked={requireApproval} onCheckedChange={setRequireApproval} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="moderation">
          <Card>
            <CardHeader>
              <CardTitle>Content Moderation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Enable Content Moderation</label>
                <Switch checked={contentModerationEnabled} onCheckedChange={setContentModerationEnabled} />
              </div>
              <div>
                <label className="text-sm font-medium">Auto-Moderate Content</label>
                <Switch checked={autoModerate} onCheckedChange={setAutoModerate} />
              </div>
              <div>
                <label className="text-sm font-medium">Toxicity Threshold (%)</label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={Math.round(toxicityThreshold * 100)}
                  onChange={(e) => setToxicityThreshold(parseInt(e.target.value) / 100)}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Banned Keywords</label>
                <Textarea
                  value={bannedKeywords.join('\n')}
                  onChange={(e) => setBannedKeywords(e.target.value.split('\n').filter(Boolean))}
                  placeholder="One keyword per line"
                  rows={4}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">New Members</label>
                <Switch checked={newMembersNotif} onCheckedChange={setNewMembersNotif} />
              </div>
              <div>
                <label className="text-sm font-medium">New Content</label>
                <Switch checked={newContentNotif} onCheckedChange={setNewContentNotif} />
              </div>
              <div>
                <label className="text-sm font-medium">Reports</label>
                <Switch checked={reportsNotif} onCheckedChange={setReportsNotif} />
              </div>
              <div>
                <label className="text-sm font-medium">Analytics</label>
                <Switch checked={analyticsNotif} onCheckedChange={setAnalyticsNotif} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Branding Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Primary Color</label>
                <Input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Logo URL</label>
                <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Banner URL</label>
                <Input value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle>Integration Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Slack Webhook URL</label>
                <Input
                  type="password"
                  value={slackWebhook}
                  onChange={(e) => setSlackWebhook(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Discord Webhook URL</label>
                <Input
                  type="password"
                  value={discordWebhook}
                  onChange={(e) => setDiscordWebhook(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Email Notifications</label>
                <Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
