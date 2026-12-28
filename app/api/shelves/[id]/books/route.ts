/**
 * POST /api/shelves/:id/books - Add a book to a shelf.
 *
 * The shelf store (`lib/stores/shelf-store.ts`) posts to this path; the
 * handler is shared with POST /api/shelves/:id, which takes the same params.
 */
export { POST } from '../route'
