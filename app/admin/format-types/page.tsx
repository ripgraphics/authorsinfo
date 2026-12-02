import type { Metadata } from 'next'
import { AdminTableEditor } from '@/components/admin/admin-table-editor'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Format Types Management | Author's Info Admin",
  description: 'Manage format types for the application',
}

export default function FormatTypesPage() {
  return (
    <div className="p-4 space-y-6">
      <AdminTableEditor title="Format Type" tableName="format_types" hasDescription={true} />
    </div>
  )
}
