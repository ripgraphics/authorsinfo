import type { Metadata } from 'next'
import { AdminTableEditor } from '@/components/admin/admin-table-editor'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Roles Management | Author's Info Admin",
  description: 'Manage roles for the application',
}

export default function RolesPage() {
  return (
    <div className="p-4 space-y-6">
      <AdminTableEditor title="Role" tableName="roles" hasDescription={true} />
    </div>
  )
}
