/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as actions_fetch_isbndb_book_details from "../actions/fetch_isbndb_book_details.js";
import type * as actions_verifySupabaseJwt from "../actions/verifySupabaseJwt.js";
import type * as auth from "../auth.js";
import type * as clear_dev from "../clear_dev.js";
import type * as mutations_activities from "../mutations/activities.js";
import type * as mutations_admin from "../mutations/admin.js";
import type * as mutations_albums from "../mutations/albums.js";
import type * as mutations_authors from "../mutations/authors.js";
import type * as mutations_backfill_user_roles from "../mutations/backfill_user_roles.js";
import type * as mutations_books from "../mutations/books.js";
import type * as mutations_bulk_import from "../mutations/bulk_import.js";
import type * as mutations_comments from "../mutations/comments.js";
import type * as mutations_createAlbum from "../mutations/createAlbum.js";
import type * as mutations_fixImageEntityIds from "../mutations/fixImageEntityIds.js";
import type * as mutations_follows from "../mutations/follows.js";
import type * as mutations_friends from "../mutations/friends.js";
import type * as mutations_groups from "../mutations/groups.js";
import type * as mutations_import_by_entity from "../mutations/import_by_entity.js";
import type * as mutations_notifications from "../mutations/notifications.js";
import type * as mutations_photos from "../mutations/photos.js";
import type * as mutations_publishers from "../mutations/publishers.js";
import type * as mutations_reading_progress from "../mutations/reading_progress.js";
import type * as mutations_remap_album_owner_ids from "../mutations/remap_album_owner_ids.js";
import type * as mutations_setAlbumCover from "../mutations/setAlbumCover.js";
import type * as mutations_shelves from "../mutations/shelves.js";
import type * as mutations_sync_profiles from "../mutations/sync_profiles.js";
import type * as mutations_uploads from "../mutations/uploads.js";
import type * as queries_activities from "../queries/activities.js";
import type * as queries_admin from "../queries/admin.js";
import type * as queries_authorList from "../queries/authorList.js";
import type * as queries_authors from "../queries/authors.js";
import type * as queries_bookAuthors from "../queries/bookAuthors.js";
import type * as queries_bookImages from "../queries/bookImages.js";
import type * as queries_bookList from "../queries/bookList.js";
import type * as queries_books from "../queries/books.js";
import type * as queries_comments from "../queries/comments.js";
import type * as queries_contactInfo from "../queries/contactInfo.js";
import type * as queries_debug from "../queries/debug.js";
import type * as queries_discussions from "../queries/discussions.js";
import type * as queries_engagement from "../queries/engagement.js";
import type * as queries_entityImages from "../queries/entityImages.js";
import type * as queries_entity_types from "../queries/entity_types.js";
import type * as queries_events from "../queries/events.js";
import type * as queries_follows from "../queries/follows.js";
import type * as queries_friends from "../queries/friends.js";
import type * as queries_groups from "../queries/groups.js";
import type * as queries_messages from "../queries/messages.js";
import type * as queries_notifications from "../queries/notifications.js";
import type * as queries_photoAlbum from "../queries/photoAlbum.js";
import type * as queries_photoDetail from "../queries/photoDetail.js";
import type * as queries_photos from "../queries/photos.js";
import type * as queries_publisherList from "../queries/publisherList.js";
import type * as queries_publishers from "../queries/publishers.js";
import type * as queries_readingProgress from "../queries/readingProgress.js";
import type * as queries_reviews from "../queries/reviews.js";
import type * as queries_shelves from "../queries/shelves.js";
import type * as queries_timeline from "../queries/timeline.js";
import type * as queries_users from "../queries/users.js";
import type * as queries_users_by_permalink from "../queries/users_by_permalink.js";
import type * as seed_dev from "../seed_dev.js";
import type * as shared_bookCovers from "../shared/bookCovers.js";
import type * as shared_follows from "../shared/follows.js";
import type * as shared_friends from "../shared/friends.js";
import type * as shared_images from "../shared/images.js";
import type * as supabaseTables from "../supabaseTables.js";
import type * as tables from "../tables.js";
import type * as tables_mutations from "../tables_mutations.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "actions/fetch_isbndb_book_details": typeof actions_fetch_isbndb_book_details;
  "actions/verifySupabaseJwt": typeof actions_verifySupabaseJwt;
  auth: typeof auth;
  clear_dev: typeof clear_dev;
  "mutations/activities": typeof mutations_activities;
  "mutations/admin": typeof mutations_admin;
  "mutations/albums": typeof mutations_albums;
  "mutations/authors": typeof mutations_authors;
  "mutations/backfill_user_roles": typeof mutations_backfill_user_roles;
  "mutations/books": typeof mutations_books;
  "mutations/bulk_import": typeof mutations_bulk_import;
  "mutations/comments": typeof mutations_comments;
  "mutations/createAlbum": typeof mutations_createAlbum;
  "mutations/fixImageEntityIds": typeof mutations_fixImageEntityIds;
  "mutations/follows": typeof mutations_follows;
  "mutations/friends": typeof mutations_friends;
  "mutations/groups": typeof mutations_groups;
  "mutations/import_by_entity": typeof mutations_import_by_entity;
  "mutations/notifications": typeof mutations_notifications;
  "mutations/photos": typeof mutations_photos;
  "mutations/publishers": typeof mutations_publishers;
  "mutations/reading_progress": typeof mutations_reading_progress;
  "mutations/remap_album_owner_ids": typeof mutations_remap_album_owner_ids;
  "mutations/setAlbumCover": typeof mutations_setAlbumCover;
  "mutations/shelves": typeof mutations_shelves;
  "mutations/sync_profiles": typeof mutations_sync_profiles;
  "mutations/uploads": typeof mutations_uploads;
  "queries/activities": typeof queries_activities;
  "queries/admin": typeof queries_admin;
  "queries/authorList": typeof queries_authorList;
  "queries/authors": typeof queries_authors;
  "queries/bookAuthors": typeof queries_bookAuthors;
  "queries/bookImages": typeof queries_bookImages;
  "queries/bookList": typeof queries_bookList;
  "queries/books": typeof queries_books;
  "queries/comments": typeof queries_comments;
  "queries/contactInfo": typeof queries_contactInfo;
  "queries/debug": typeof queries_debug;
  "queries/discussions": typeof queries_discussions;
  "queries/engagement": typeof queries_engagement;
  "queries/entityImages": typeof queries_entityImages;
  "queries/entity_types": typeof queries_entity_types;
  "queries/events": typeof queries_events;
  "queries/follows": typeof queries_follows;
  "queries/friends": typeof queries_friends;
  "queries/groups": typeof queries_groups;
  "queries/messages": typeof queries_messages;
  "queries/notifications": typeof queries_notifications;
  "queries/photoAlbum": typeof queries_photoAlbum;
  "queries/photoDetail": typeof queries_photoDetail;
  "queries/photos": typeof queries_photos;
  "queries/publisherList": typeof queries_publisherList;
  "queries/publishers": typeof queries_publishers;
  "queries/readingProgress": typeof queries_readingProgress;
  "queries/reviews": typeof queries_reviews;
  "queries/shelves": typeof queries_shelves;
  "queries/timeline": typeof queries_timeline;
  "queries/users": typeof queries_users;
  "queries/users_by_permalink": typeof queries_users_by_permalink;
  seed_dev: typeof seed_dev;
  "shared/bookCovers": typeof shared_bookCovers;
  "shared/follows": typeof shared_follows;
  "shared/friends": typeof shared_friends;
  "shared/images": typeof shared_images;
  supabaseTables: typeof supabaseTables;
  tables: typeof tables;
  tables_mutations: typeof tables_mutations;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
};
