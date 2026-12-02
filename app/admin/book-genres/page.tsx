import type { Metadata } from 'next'
import { AdminTableEditor } from '@/components/admin/admin-table-editor'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Book Genres Management | Author's Info Admin",
  description: 'Manage book genres for the application',
}

export default function BookGenresPage() {
  return (
    <div className="p-4 space-y-6">
      <AdminTableEditor title="Book Genre" tableName="book_genres" hasDescription={true} />
    </div>
  )
}
