/**
 * Gamification Dashboard Page
 * Displays badges, achievements, and leaderboards
 */

import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { fetchQuery } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { GamificationDashboardClient } from './gamification-dashboard-client';

export const metadata: Metadata = {
  title: 'Achievements & Leaderboards | Reading Community',
  description: 'View your badges, achievements, and see how you rank against other readers',
};

async function getCurrentUser() {
  try {
    const user = await fetchQuery(api.auth.getCurrentUser, {})
    return user ?? null
  } catch {
    return null
  }
}

export default async function GamificationPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return <GamificationDashboardClient userId={user.supabaseId ?? user.userId} />;
}
