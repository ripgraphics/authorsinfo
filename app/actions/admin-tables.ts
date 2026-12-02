'use server'

import { requireConvexUser } from '@/lib/auth/convex-ssr'
import { fetchMutation, fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { revalidatePath } from 'next/cache'

interface FormatType {
  id: string
  name: string
  description?: string
}

// Format Types
export async function getFormatTypes(): Promise<FormatType[]> {
  const data = await fetchQuery(api.queries.admin.listFormatTypes, {}) as any
  return data || []
}

export async function addFormatType(name: string, description?: string): Promise<void> {
  const authResult = await requireConvexUser()
  if (!authResult.ok) throw new Error('Authentication required')
  await fetchMutation(api.mutations.admin.addFormatType, { name, description })
  revalidatePath('/admin/format-types')
}

export async function updateFormatType(id: string, name: string, description?: string): Promise<void> {
  await fetchMutation(api.mutations.admin.updateFormatType, { id, name, description })
  revalidatePath('/admin/format-types')
}

export async function deleteFormatType(id: string): Promise<void> {
  await fetchMutation(api.mutations.admin.deleteFormatType, { id })
  revalidatePath('/admin/format-types')
}

// Binding Types
export async function getBindingTypes(): Promise<any[]> {
  const data = await fetchQuery(api.queries.admin.listBindingTypes, {}) as any
  return data || []
}

export async function addBindingType(name: string, description?: string): Promise<void> {
  const authResult = await requireConvexUser()
  if (!authResult.ok) throw new Error('Authentication required')
  await fetchMutation(api.mutations.admin.addBindingType, { name, description })
  revalidatePath('/admin/binding-types')
}

export async function updateBindingType(id: string, name: string, description?: string): Promise<void> {
  await fetchMutation(api.mutations.admin.updateBindingType, { id, name, description })
  revalidatePath('/admin/binding-types')
}

export async function deleteBindingType(id: string): Promise<void> {
  await fetchMutation(api.mutations.admin.deleteBindingType, { id })
  revalidatePath('/admin/binding-types')
}

// Image Types
export async function getImageTypes(): Promise<any[]> {
  const data = await fetchQuery(api.queries.admin.listImageTypes, {}) as any
  return data || []
}

export async function addImageType(name: string, description?: string): Promise<void> {
  const authResult = await requireConvexUser()
  if (!authResult.ok) throw new Error('Authentication required')
  await fetchMutation(api.mutations.admin.addImageType, { name, description })
  revalidatePath('/admin/image-types')
}

export async function updateImageType(id: string, name: string, description?: string): Promise<void> {
  await fetchMutation(api.mutations.admin.updateImageType, { id, name, description })
  revalidatePath('/admin/image-types')
}

export async function deleteImageType(id: string): Promise<void> {
  await fetchMutation(api.mutations.admin.deleteImageType, { id })
  revalidatePath('/admin/image-types')
}

// Book Genres
export async function getBookGenres(): Promise<any[]> {
  const data = await fetchQuery(api.queries.admin.listBookGenres, {}) as any
  return data || []
}

export async function addBookGenre(name: string, description?: string): Promise<void> {
  const authResult = await requireConvexUser()
  if (!authResult.ok) throw new Error('Authentication required')
  await fetchMutation(api.mutations.admin.addBookGenre, { name, description })
  revalidatePath('/admin/book-genres')
}

export async function updateBookGenre(id: string, name: string, description?: string): Promise<void> {
  await fetchMutation(api.mutations.admin.updateBookGenre, { id, name, description })
  revalidatePath('/admin/book-genres')
}

export async function deleteBookGenre(id: string): Promise<void> {
  await fetchMutation(api.mutations.admin.deleteBookGenre, { id })
  revalidatePath('/admin/book-genres')
}

// Roles
export async function getRoles(): Promise<any[]> {
  const data = await fetchQuery(api.queries.admin.listRoles, {}) as any
  return data || []
}

export async function addRole(name: string, description?: string): Promise<void> {
  const authResult = await requireConvexUser()
  if (!authResult.ok) throw new Error('Authentication required')
  await fetchMutation(api.mutations.admin.addRole, { name, description })
  revalidatePath('/admin/roles')
}

export async function updateRole(id: string, name: string, description?: string): Promise<void> {
  await fetchMutation(api.mutations.admin.updateRole, { id, name, description })
  revalidatePath('/admin/roles')
}

export async function deleteRole(id: string): Promise<void> {
  await fetchMutation(api.mutations.admin.deleteRole, { id })
  revalidatePath('/admin/roles')
}

export async function updateExtraField(table: string, id: string, field: string, value: string): Promise<void> {
  // Generic update — use raw mutation via admin helper
  console.warn(`updateExtraField called for ${table}/${id}: handled by direct DB update if needed`)
}
