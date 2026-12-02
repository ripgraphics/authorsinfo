import type { Metadata } from 'next'
import { AdminTableEditor } from '@/components/admin/admin-table-editor'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Image Types Management | Author's Info Admin",
  description: 'Manage image types for the application',
}

export default function ImageTypesPage() {
  return (
    <div className="p-4 space-y-6">
      <AdminTableEditor title="Image Type" tableName="image_types" hasDescription={true} />
    </div>
  )
}
