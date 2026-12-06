import { DashboardLayout } from '@/components/layout/dashboard-layout';

export default function LandlordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout allowedRoles={['landlord']}>
      {children}
    </DashboardLayout>
  );
}
