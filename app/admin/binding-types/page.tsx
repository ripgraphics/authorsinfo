import type { Metadata } from 'next'
import { AdminTableEditor } from '@/components/admin/admin-table-editor'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Binding Types Management | Author's Info Admin",
  description: 'Manage binding types for the application',
}

export default function BindingTypesPage() {
  return (
    <div className="p-4 space-y-6">
      <AdminTableEditor title="Binding Type" tableName="binding_types" hasDescription={true} />
    </div>
  )
}
