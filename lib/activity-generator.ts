import { convexMutation } from '@/lib/convex-server'

const SUPABASE_NOT_MIGRATED =
  'Activity generator not yet migrated to Convex. See migration status.'

// Main function to generate author-related activities
export async function generateAuthorActivities(
  _authorId: string,
  _adminUserId: string
): Promise<boolean> {
  console.error(SUPABASE_NOT_MIGRATED);
  return false;
}

// Generate activities for books
export async function generateBookActivities(
  _bookId: string,
  _adminUserId: string
): Promise<boolean> {
  console.error(SUPABASE_NOT_MIGRATED);
  return false;
}

// Generate activities for publishers
export async function generatePublisherActivities(
  _publisherId: string,
  _adminUserId: string
): Promise<boolean> {
  console.error(SUPABASE_NOT_MIGRATED);
  return false;
}

// Generate activities for user profiles
export async function generateUserProfileActivities(
  _userId: string,
  _adminUserId: string
): Promise<boolean> {
  console.error(SUPABASE_NOT_MIGRATED);
  return false;
}

// Generate activities for groups
export async function generateGroupActivities(
  _groupId: string,
  _adminUserId: string
): Promise<boolean> {
  console.error(SUPABASE_NOT_MIGRATED);
  return false;
}

// Generate activities for all existing authors
export async function generateAllAuthorActivities(
  _adminUserId: string
): Promise<{ success: boolean; count: number }> {
  console.error(SUPABASE_NOT_MIGRATED);
  return { success: false, count: 0 };
}

// Generate activities for all existing books
export async function generateAllBookActivities(
  _adminUserId: string
): Promise<{ success: boolean; count: number }> {
  console.error(SUPABASE_NOT_MIGRATED);
  return { success: false, count: 0 };
}

// Generate activities for all existing publishers
export async function generateAllPublisherActivities(
  _adminUserId: string
): Promise<{ success: boolean; count: number }> {
  console.error(SUPABASE_NOT_MIGRATED);
  return { success: false, count: 0 };
}

// Generate activities for all existing user profiles
export async function generateAllUserProfileActivities(
  _adminUserId: string
): Promise<{ success: boolean; count: number }> {
  console.error(SUPABASE_NOT_MIGRATED);
  return { success: false, count: 0 };
}

// Generate activities for all existing groups
export async function generateAllGroupActivities(
  _adminUserId: string
): Promise<{ success: boolean; count: number }> {
  console.error(SUPABASE_NOT_MIGRATED);
  return { success: false, count: 0 };
}

// Generate activities for all entity types
export async function generateAllActivities(_adminUserId: string): Promise<{
  success: boolean
  counts: {
    authors: number
    books: number
    publishers: number
    userProfiles: number
    groups: number
  }
}> {
  console.error(SUPABASE_NOT_MIGRATED);
  return {
    success: false,
    counts: { authors: 0, books: 0, publishers: 0, userProfiles: 0, groups: 0 },
  };
}
