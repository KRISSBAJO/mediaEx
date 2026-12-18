import type { Metadata } from 'next'
import AdminOverview from '@/components/admin/views/AdminOverview'

export const metadata: Metadata = { title: { absolute: 'Overview · Site admin · FileTub' } }

export default function Page() {
  return <AdminOverview />
}
