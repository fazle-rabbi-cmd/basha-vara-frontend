'use client';

import { Suspense } from 'react';
import { RentLedgerDashboard } from '@/components/features/rent-ledger/rent-ledger-dashboard';
import { Skeleton } from '@/components/ui/skeleton';

export default function LandlordRentLedgerPage() {
  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">
          Rent Ledger
        </h1>
        <p className="text-muted-foreground">
          Track rent payments and utility charges for your properties
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RentLedgerDashboard />
      </Suspense>
    </div>
  );
}
