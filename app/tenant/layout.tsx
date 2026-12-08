import { DashboardLayout } from '@/components/layout/dashboard-layout';

export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout allowedRoles={['tenant']}>
      {children}
    </DashboardLayout>
  );
}
