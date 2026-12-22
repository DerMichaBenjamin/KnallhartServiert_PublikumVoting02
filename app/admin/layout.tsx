import './admin.css';
import './podcast-print-fix.css';
import AdminLayout from '@/components/admin/AdminLayout';

import { keepOutOfSearch } from '@/lib/publicSeo';

export const metadata = keepOutOfSearch;

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
