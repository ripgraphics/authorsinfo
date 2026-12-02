import { mutation } from '../_generated/server'
import { v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { components as c } from '../_generated/api'

/**
 * Create a group — mirrors `createGroupWithValidation` server action.
 */
export const createGroup = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    isPrivate: v.optional(v.boolean()),
    isDiscoverable: v.optional(v.boolean()),
    joinMethod: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    category: v.optional(v.string()),
    location: v.optional(v.string()),
    coverImageUrl: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    settings: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const now = new Date().toISOString()

    const groupId = await ctx.db.insert('groups', {
      name: args.name.trim(),
      description: args.description ?? null,
      isPrivate: args.isPrivate ?? false,
      isDiscoverable: args.isDiscoverable ?? true,
      joinMethod: args.joinMethod ?? 'open',
      tags: args.tags ?? null,
      category: args.category ?? null,
      location: args.location ?? null,
      coverImageUrl: args.coverImageUrl ?? null,
      avatarUrl: args.avatarUrl ?? null,
      ownerId: supabaseUserId,
      memberCount: 1,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    })

    // Add creator as owner member
    await ctx.db.insert('groupMembers', {
      groupId: groupId as unknown as string,
      userId: supabaseUserId,
      role: 'owner',
      status: 'active',
      joinedAt: now,
    })

    // Create default Member role
    await ctx.db.insert('groupRoles', {
      groupId: groupId as unknown as string,
      name: 'Member',
      description: 'Standard group member',
      permissions: ['view_content', 'create_content'],
      isDefault: true,
      isSystemRole: true,
      displayOrder: 3,
      createdAt: now,
    })

    // Create default settings
    await ctx.db.insert('groupSettings', {
      groupId: groupId as unknown as string,
      allowMemberInvites: true,
      allowMemberPosts: true,
      requirePostApproval: false,
      createdAt: now,
    })

    return { success: true, group: { id: groupId as unknown as string } }
  },
})

/**
 * Add a member to a group — mirrors `manage-members` add member.
 */
export const addGroupMember = mutation({
  args: {
    groupId: v.string(),
    userId: v.string(),
    roleId: v.optional(v.string()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    await ctx.db.insert('groupMembers', {
      groupId: args.groupId,
      userId: args.userId,
      role: args.roleId ?? 'member',
      status: args.status ?? 'active',
      joinedAt: now,
    })

    return { success: true }
  },
})

/**
 * Update a group member — mirrors `manage-members` update member.
 */
export const updateGroupMember = mutation({
  args: {
    groupId: v.string(),
    userId: v.string(),
    roleId: v.optional(v.string()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const member = await ctx.db
      .query('groupMembers')
      .filter(q => q.and(q.eq(q.field('groupId'), args.groupId), q.eq(q.field('userId'), args.userId)))
      .first()

    if (!member) {
      throw new Error('Member not found')
    }

    const updateData: Record<string, any> = {}
    if (args.roleId !== undefined) updateData.role = args.roleId
    if (args.status !== undefined) updateData.status = args.status

    await ctx.db.patch(member._id, updateData)

    return { success: true }
  },
})

/**
 * Remove a member from a group — mirrors `manage-members` remove member.
 */
export const removeGroupMember = mutation({
  args: {
    groupId: v.string(),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const member = await ctx.db
      .query('groupMembers')
      .filter(q => q.and(q.eq(q.field('groupId'), args.groupId), q.eq(q.field('userId'), args.userId)))
      .first()

    if (member) {
      await ctx.db.delete(member._id)
    }

    return { success: true }
  },
})

/**
 * Create a group role — mirrors `manage-roles` create role.
 */
export const createGroupRole = mutation({
  args: {
    groupId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    permissions: v.optional(v.array(v.string())),
    isDefault: v.optional(v.boolean()),
    displayOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    const role = await ctx.db.insert('groupRoles', {
      groupId: args.groupId,
      name: args.name.trim(),
      description: args.description ?? null,
      permissions: args.permissions ?? [],
      isDefault: args.isDefault ?? false,
      isSystemRole: false,
      displayOrder: args.displayOrder ?? 0,
      createdAt: now,
    })

    return { success: true, role }
  },
})

/**
 * Update a group role — mirrors `manage-roles` update role.
 */
export const updateGroupRole = mutation({
  args: {
    groupId: v.string(),
    roleId: v.string(),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    permissions: v.optional(v.array(v.string())),
    isDefault: v.optional(v.boolean()),
    displayOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const role = await ctx.db.get('groupRoles', args.roleId as never)
    if (!role || (role as { groupId?: string }).groupId !== args.groupId) {
      throw new Error('Role not found')
    }

    const updateData: Record<string, any> = {}
    if (args.name !== undefined) updateData.name = args.name.trim()
    if (args.description !== undefined) updateData.description = args.description
    if (args.permissions !== undefined) updateData.permissions = args.permissions
    if (args.isDefault !== undefined) updateData.isDefault = args.isDefault
    if (args.displayOrder !== undefined) updateData.displayOrder = args.displayOrder

    await ctx.db.patch(args.roleId as never, updateData)

    return { success: true }
  },
})

/**
 * Delete a group role — mirrors `manage-roles` delete role.
 */
export const deleteGroupRole = mutation({
  args: {
    groupId: v.string(),
    roleId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const role = await ctx.db.get('groupRoles', args.roleId as never)
    if (!role || (role as { groupId?: string }).groupId !== args.groupId) {
      throw new Error('Role not found')
    }

    await ctx.db.delete(args.roleId as never)

    return { success: true }
  },
})

/**
 * Create a group invitation — mirrors `manage-invitations` create invitation.
 */
export const createGroupInvitation = mutation({
  args: {
    groupId: v.string(),
    inviteeEmail: v.optional(v.string()),
    inviteeUserId: v.optional(v.string()),
    roleId: v.optional(v.string()),
    message: v.optional(v.string()),
    expiresAt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const now = new Date().toISOString()

    const invitation = await ctx.db.insert('groupInvitations', {
      groupId: args.groupId,
      inviterId: userId,
      inviteeEmail: args.inviteeEmail ?? null,
      inviteeUserId: args.inviteeUserId ?? null,
      roleId: args.roleId ?? null,
      message: args.message ?? null,
      expiresAt: args.expiresAt ?? null,
      status: 'pending',
      createdAt: now,
    })

    return { success: true, invitation }
  },
})

/**
 * Accept a group invitation — mirrors `accept-invitation`.
 */
export const acceptGroupInvitation = mutation({
  args: {
    invitationId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const invitation = await ctx.db.get('groupInvitations', args.invitationId as never)
    if (!invitation || (invitation as { status?: string }).status !== 'pending') {
      throw new Error('Invitation not found or already processed')
    }

    const now = new Date().toISOString()

    await ctx.db.patch(args.invitationId as never, {
      status: 'accepted',
      acceptedAt: now,
    })

    // Add user as member
    await ctx.db.insert('groupMembers', {
      groupId: (invitation as { groupId?: string }).groupId,
      userId,
      role: 'member',
      status: 'active',
      joinedAt: now,
    })

    return { success: true }
  },
})

/**
 * Decline a group invitation.
 */
export const declineGroupInvitation = mutation({
  args: {
    invitationId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const invitation = await ctx.db.get('groupInvitations', args.invitationId as never)
    if (!invitation) {
      throw new Error('Invitation not found')
    }

    await ctx.db.patch(args.invitationId as never, { status: 'declined' })

    return { success: true }
  },
})

/**
 * Cancel a group invitation.
 */
export const cancelGroupInvitation = mutation({
  args: {
    invitationId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const invitation = await ctx.db.get('groupInvitations', args.invitationId as never)
    if (!invitation) {
      throw new Error('Invitation not found')
    }

    await ctx.db.patch(args.invitationId as never, { status: 'cancelled' })

    return { success: true }
  },
})

/**
 * Join a group — mirrors `join-group`.
 */
export const joinGroup = mutation({
  args: {
    groupId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const now = new Date().toISOString()

    // Check if already a member
    const existing = await ctx.db
      .query('groupMembers')
      .filter(q => q.and(q.eq(q.field('groupId'), args.groupId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    if (existing) {
      throw new Error('Already a member of this group')
    }

    await ctx.db.insert('groupMembers', {
      groupId: args.groupId,
      userId: supabaseUserId,
      role: 'member',
      status: 'active',
      joinedAt: now,
    })

    return { success: true }
  },
})

/**
 * Leave a group — mirrors `leave-group`.
 */
export const leaveGroup = mutation({
  args: {
    groupId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const user = await ctx.db.get('users', userId as never)
    if (!user) {
      throw new Error('User not found')
    }
    const supabaseUserId = ((user as { supabaseId?: string | null }).supabaseId as string | null | undefined) ?? userId

    const member = await ctx.db
      .query('groupMembers')
      .filter(q => q.and(q.eq(q.field('groupId'), args.groupId), q.eq(q.field('userId'), supabaseUserId)))
      .first()

    if (member) {
      await ctx.db.delete(member._id)
    }

    return { success: true }
  },
})

/**
 * Update a group — mirrors `update-group-with-validation`.
 */
export const updateGroup = mutation({
  args: {
    groupId: v.string(),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    isPrivate: v.optional(v.boolean()),
    isDiscoverable: v.optional(v.boolean()),
    joinMethod: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    category: v.optional(v.string()),
    location: v.optional(v.string()),
    coverImageUrl: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    settings: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const group = await ctx.db.get('groups', args.groupId as never)
    if (!group || (group as { ownerId?: string }).ownerId !== userId) {
      throw new Error('Group not found or not authorized')
    }

    const updateData: Record<string, any> = { updatedAt: new Date().toISOString() }
    if (args.name !== undefined) updateData.name = args.name.trim()
    if (args.description !== undefined) updateData.description = args.description
    if (args.isPrivate !== undefined) updateData.isPrivate = args.isPrivate
    if (args.isDiscoverable !== undefined) updateData.isDiscoverable = args.isDiscoverable
    if (args.joinMethod !== undefined) updateData.joinMethod = args.joinMethod
    if (args.tags !== undefined) updateData.tags = args.tags
    if (args.category !== undefined) updateData.category = args.category
    if (args.location !== undefined) updateData.location = args.location
    if (args.coverImageUrl !== undefined) updateData.coverImageUrl = args.coverImageUrl
    if (args.avatarUrl !== undefined) updateData.avatarUrl = args.avatarUrl
    if (args.settings !== undefined) updateData.settings = args.settings

    await ctx.db.patch(args.groupId as never, updateData)

    return { success: true }
  },
})

/**
 * Update group settings by groupId — patch the record where groupId matches.
 */
export const updateGroupSettings = mutation({
  args: {
    groupId: v.string(),
    settings: v.any(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const settingsRows = await ctx.db
      .query('groupSettings')
      .filter(q => q.eq(q.field('groupId'), args.groupId))
      .take(1)
    const existing = settingsRows[0]
    if (!existing) {
      throw new Error('Group settings not found')
    }

    await ctx.db.patch(existing._id, {
      settings: args.settings,
      updatedAt: new Date().toISOString(),
    })

    return { success: true }
  },
})

/**
 * Update a content moderation log entry.
 */
export const updateContentModeration = mutation({
  args: {
    logId: v.string(),
    status: v.string(),
    moderatorId: v.optional(v.string()),
    resolutionNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const row = await ctx.db.get('group_content_moderation_logs', args.logId as never)
    if (!row) {
      throw new Error('Moderation log not found')
    }

    const updateData: Record<string, any> = {
      status: args.status,
      resolvedAt: new Date().toISOString(),
    }
    if (args.moderatorId !== undefined) updateData.moderatorId = args.moderatorId
    if (args.resolutionNotes !== undefined) updateData.resolutionNotes = args.resolutionNotes

    await ctx.db.patch(args.logId as never, updateData)

    return { success: true }
  },
})

/**
 * Delete a group — mirrors `delete-group`.
 */
export const deleteGroup = mutation({
  args: {
    groupId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx, c.auth)
    if (userId === null) {
      throw new Error('Authentication required')
    }

    const group = await ctx.db.get('groups', args.groupId as never)
    if (!group || (group as { ownerId?: string }).ownerId !== userId) {
      throw new Error('Group not found or not authorized')
    }

    await ctx.db.delete(args.groupId as never)

    return { success: true }
  },
})
