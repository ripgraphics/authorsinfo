import { redirect } from 'next/navigation'
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'

export const dynamic = 'force-dynamic'

/**
 * Resolves the signed-in user's profile URL and redirects to it.
 *
 * Auth and user data both come from Convex. The previous implementation read
 * the Supabase session and then looked up `users.permalink` through the
 * Supabase admin client; Supabase is decommissioned, so that path always
 * redirected to `/login`.
 */
export default async function ProfilePage() {
  const currentUser = await fetchQuery(api.auth.getCurrentUser, {}).catch(() => null)

  if (!currentUser) {
    redirect('/login')
  }

  const handle = currentUser.permalink ?? currentUser.supabaseId ?? currentUser.userId
  redirect(`/profile/${handle}`)
}
