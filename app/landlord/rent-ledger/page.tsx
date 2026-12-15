'use client';

import { Suspense } from 'react';
import { RentLedgerDashboard } from '@/components/features/rent-ledger/rent-ledger-dashboard';
import { Skeleton } from '@/components/ui/skeleton';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';

export default function LandlordRentLedgerPage() {
  return (
    <div>
      <DashboardPageHeader
        title="Rent Ledger"
        description="Track rent payments and utility charges for your properties"
        eyebrow="Landlord workspace"
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RentLedgerDashboard />
      </Suspense>
    </div>
  );
}
