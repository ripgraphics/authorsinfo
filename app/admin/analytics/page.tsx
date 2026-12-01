import { redirect } from 'next/navigation';
import { fetchQuery } from 'convex/nextjs';
import { api } from '@/convex/_generated/api';
import { AdminAnalyticsDashboard } from './client';

export default async function AdminAnalyticsPage() {
  // Check admin role via Convex
  const isAdmin = await fetchQuery(api.queries.admin.isAdmin, {});

  if (!isAdmin) {
    redirect('/login');
  }

  return (
    <div className="container mx-auto py-8">
      <AdminAnalyticsDashboard userId="" />
    </div>
  );
}
