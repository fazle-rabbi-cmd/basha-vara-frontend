import { DashboardLayout } from '@/components/layout/dashboard-layout';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout allowedRoles={['admin', 'super_admin']}>
      {children}
    </DashboardLayout>
  );
}
