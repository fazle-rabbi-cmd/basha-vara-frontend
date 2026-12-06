import { DashboardLayout } from '@/components/layout/dashboard-layout';

export default function ModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout allowedRoles={['moderator']}>
      {children}
    </DashboardLayout>
  );
}
