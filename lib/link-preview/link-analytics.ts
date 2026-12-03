/**
 * Enterprise Link Analytics Service
 * Tracks link engagement (views, clicks, shares, bookmarks)
 * Phase 4: Enterprise Link Post Component
 */

import type { LinkAnalyticsEvent } from '@/types/link-preview'

const NOT_MIGRATED = 'Link analytics DB operations not yet migrated to Convex.'

// Convex actions for analytics events can be wired here once available.

/**
 * Track link analytics event — not yet migrated to Convex.
 */
export async function trackLinkEvent(
  _event: Omit<LinkAnalyticsEvent, 'id' | 'created_at'>
): Promise<void> {
  console.warn('[link-analytics]', NOT_MIGRATED);
}

/**
 * Track link view — not yet migrated to Convex.
 */
export async function trackLinkView(
  _linkPreviewId: string,
  _postId?: string,
  _userId?: string,
  _userAgent?: string,
  _referrer?: string
): Promise<void> {
  await trackLinkEvent({
    link_preview_id: _linkPreviewId,
    post_id: _postId,
    user_id: _userId,
    event_type: 'view',
    user_agent: _userAgent,
    referrer: _referrer,
  });
}

/**
 * Track link click — not yet migrated to Convex.
 */
export async function trackLinkClick(
  _linkPreviewId: string,
  _postId?: string,
  _userId?: string,
  _userAgent?: string,
  _referrer?: string,
  _ipAddress?: string
): Promise<void> {
  await trackLinkEvent({
    link_preview_id: _linkPreviewId,
    post_id: _postId,
    user_id: _userId,
    event_type: 'click',
    user_agent: _userAgent,
    referrer: _referrer,
    ip_address: _ipAddress,
  });
}

/**
 * Track link share — not yet migrated to Convex.
 */
export async function trackLinkShare(
  _linkPreviewId: string,
  _postId?: string,
  _userId?: string
): Promise<void> {
  await trackLinkEvent({
    link_preview_id: _linkPreviewId,
    post_id: _postId,
    user_id: _userId,
    event_type: 'share',
  });
}

/**
 * Track link bookmark — not yet migrated to Convex.
 */
export async function trackLinkBookmark(
  _linkPreviewId: string,
  _postId?: string,
  _userId?: string
): Promise<void> {
  await trackLinkEvent({
    link_preview_id: _linkPreviewId,
    post_id: _postId,
    user_id: _userId,
    event_type: 'bookmark',
  });
}

/**
 * Get link analytics summary — not yet migrated to Convex.
 */
export async function getLinkAnalytics(
  _linkPreviewId: string
): Promise<{
  views: number
  clicks: number
  shares: number
  bookmarks: number
  clickThroughRate: number
}> {
  console.warn('[link-analytics]', NOT_MIGRATED);
  return { views: 0, clicks: 0, shares: 0, bookmarks: 0, clickThroughRate: 0 };
}

/**
 * Get popular links — not yet migrated to Convex.
 */
export async function getPopularLinks(
  _limit: number = 10,
  _days: number = 7
): Promise<
  Array<{
    link_preview_id: string
    url: string
    title?: string
    clicks: number
    views: number
    clickThroughRate: number
  }>
> {
  console.warn('[link-analytics]', NOT_MIGRATED);
  return [];
}
