import { NextRequest, NextResponse } from 'next/server'
import { fetchQuery, fetchMutation } from 'convex/nextjs'
import { api } from '@/convex/_generated/api'
import { convexServer } from '@/lib/convex-server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Helper to coerce any raw convex book doc into a flattened supabase-like shape
function flattenBook(book: any): any {
  if (!book) return null
  return {
    id: book.supabaseId ?? book._id,
    title: book.title ?? null,
    subtitle: book.subtitle ?? null,
    description: book.description ?? null,
    isbn13: book.isbn13 ?? null,
    isbn10: book.isbn10 ?? null,
    published_at: book.publishedAt ? new Date(book.publishedAt).toISOString() : null,
    publisher_id: book.publisherId ?? null,
    page_count: book.pageCount ?? null,
    language: book.language ?? null,
    format: book.format ?? null,
    cover_image_id: book.coverImageId ?? null,
    cover_image_url: book.coverUrl ?? null,
    price: book.price ?? null,
    currency: book.currency ?? null,
    is_available: book.isAvailable ?? null,
    created_at: new Date(book.createdAt ?? Date.now()).toISOString(),
    updated_at: new Date(book.updatedAt ?? Date.now()).toISOString(),
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: bookId } = await params
    if (!bookId) {
      return NextResponse.json({ error: 'Book ID is required' }, { status: 400 })
    }

    const raw = await convexServer.query(api.queries.books.getBookDetails, { id: bookId })
    if (!raw) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    const bookDoc = (raw as { book?: any }).book ?? null
    const publishers = (raw as { publisher?: any })?.publisher ?? null
    const bookData = flattenBook(bookDoc)

    // Try to resolve the cover image from the images table via the album system.
    try {
      const frontImages: any[] = await convexServer.query(api.queries.bookImages.getBookImages, {
        bookId: bookData?.id ?? bookId,
      })
      const front = Array.isArray(frontImages) ? frontImages.find((img: any) => img.image_type === 'book_cover_front') ?? frontImages[0] : null
      if (front?.image_id && front?.image_url) {
        bookData.cover_image = {
          id: front.image_id,
          url: front.image_url,
          alt_text: front.alt_text ?? null,
        }
        // Repair legacy cover_image_id when needed
        if ((bookData as any).cover_image_id !== front.image_id) {
          await fetchMutation(api.mutations.books.patchBook, {
            id: bookData.id,
            fields: { coverImageId: front.image_id },
          })
        }
      } else if (!bookData.cover_image) {
        bookData.cover_image = null
      }
    } catch (_e) {
      // Cover resolution is best-effort.
    }

    return NextResponse.json({ success: true, data: bookData })
  } catch (error) {
    console.error('Error fetching book:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: bookId } = await params
    if (!bookId) {
      return NextResponse.json({ error: 'Book ID is required' }, { status: 400 })
    }

    const updateData = (await request.json()) as Record<string, unknown>
    if (!updateData || typeof updateData !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    // Validate UUID fields
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const uuidFields = ['binding_type_id', 'format_type_id', 'status_id', 'author_id', 'publisher_id', 'cover_image_id']
    for (const field of uuidFields) {
      const val = updateData[field]
      if (val !== undefined && val !== null && typeof val === 'string' && !uuidRegex.test(val)) {
        return NextResponse.json(
          { error: `Invalid UUID format for field '${field}': ${val}` },
          { status: 400 }
        )
      }
    }

    // Flatten fields to Convex camelCase keys
    const camelCaseMap: Record<string, string> = {
      binding_type_id: 'bindingTypeId',
      format_type_id: 'formatTypeId',
      status_id: 'statusId',
      author_id: 'authorId',
      publisher_id: 'publisherId',
      cover_image_id: 'coverImageId',
    }
    const fields: Record<string, any> = {}
    for (const [key, value] of Object.entries(updateData)) {
      fields[camelCaseMap[key] ?? key] = value
    }

    const result = await fetchMutation(api.mutations.books.patchBook, {
      id: bookId,
      fields,
    })
    if (!result?.success) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    // Re-fetch the updated book to return it
    const raw = await convexServer.query(api.queries.books.getBookDetails, { id: bookId })
    const bookData = flattenBook((raw as { book?: any })?.book ?? null)

    return NextResponse.json({ success: true, data: bookData })
  } catch (error) {
    console.error('Error updating book:', error)
    const msg = error instanceof Error ? error.message : 'Internal server error'
    if (msg === 'Book not found') {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}