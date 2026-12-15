'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, TrendingUp, PieChart } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PortfolioHealthProps {
  totalProperties: number;
  availableProperties: number;
  rentedProperties: number;
  pausedProperties: number;
  draftProperties: number;
  className?: string;
}

export function PortfolioHealth({
  totalProperties,
  availableProperties,
  rentedProperties,
  pausedProperties,
  draftProperties,
  className,
}: PortfolioHealthProps) {
  const occupancyRate = totalProperties > 0 ? Math.round((rentedProperties / totalProperties) * 100) : 0;
  const availableRate = totalProperties > 0 ? Math.round((availableProperties / totalProperties) * 100) : 0;

  const statusData = [
    { label: 'Available', value: availableProperties, color: 'bg-success' },
    { label: 'Rented', value: rentedProperties, color: 'bg-primary' },
    { label: 'Paused', value: pausedProperties, color: 'bg-warning' },
    { label: 'Draft', value: draftProperties, color: 'bg-muted-foreground' },
  ].filter((item) => item.value > 0);

  const totalActive = statusData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5', className)}>
      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Total Properties
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {totalProperties}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Portfolio listings
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform hover:scale-105">
              <Building2 className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Available Units
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {availableProperties}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {availableRate}% of portfolio
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success transition-transform hover:scale-105">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Occupancy Rate
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {occupancyRate}%
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {rentedProperties} rented units
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform hover:scale-105">
              <PieChart className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Status Distribution
              </p>
              <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-muted">
                {statusData.map((item) => (
                  <span
                    key={item.label}
                    className={item.color}
                    style={{ width: totalActive > 0 ? `${(item.value / totalActive) * 100}%` : '0%' }}
                    title={`${item.label}: ${item.value}`}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {statusData.map((item) => (
                  <div key={item.label} className="flex items-center gap-1 text-xs">
                    <span className={`h-2 w-2 rounded-full ${item.color}`} />
                    <span className="text-muted-foreground">{item.label}: {item.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-transform hover:scale-105 font-bold text-sm">
              ৳
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
