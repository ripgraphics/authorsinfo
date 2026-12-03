/**
 * Achievement Engine
 * Automatically awards badges based on user activity
 */

export type AchievementTrigger =
  | 'book_completed'
  | 'pages_logged'
  | 'challenge_completed'
  | 'streak_updated'
  | 'friend_added'
  | 'review_written'
  | 'shelf_created';

interface BadgeCheckResult {
  badgeId: string;
  badgeName: string;
  awarded: boolean;
}

const SUPABASE_NOT_MIGRATED =
  'Achievement engine not yet migrated to Convex. See migration status.';

async function notImplemented(): Promise<never> {
  throw new Error(SUPABASE_NOT_MIGRATED);
}

// Check and award badges for a user based on a trigger event
export async function checkAndAwardBadges(
  _userId: string,
  _trigger: AchievementTrigger,
  _context?: Record<string, any>
): Promise<BadgeCheckResult[]> {
  throw new Error(SUPABASE_NOT_MIGRATED);
}

/**
 * Get the current value for a requirement type — not implemented.
 */
async function getCurrentValue(
  _userId: string,
  _requirementType: string,
  _context?: Record<string, any>
): Promise<number> {
  return await notImplemented();
}

/**
 * Get user's badge progress for all badge types — not implemented.
 */
export async function getUserBadgeProgress(_userId: string) {
  throw new Error(SUPABASE_NOT_MIGRATED);
}
