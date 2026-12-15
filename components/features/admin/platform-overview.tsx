'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, Users, Calendar, FileText, Activity, Server, CheckCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlatformOverviewProps {
  totalProperties: number;
  publishedProperties: number;
  pausedProperties: number;
  draftProperties: number;
  rentedProperties: number;
  totalTenants: number;
  totalLandlords: number;
  totalVisits: number;
  totalApplications: number;
  className?: string;
}

export function PlatformOverview({
  totalProperties,
  publishedProperties,
  pausedProperties,
  draftProperties,
  rentedProperties,
  totalTenants,
  totalLandlords,
  totalVisits,
  totalApplications,
  className,
}: PlatformOverviewProps) {
  const occupancyRate = totalProperties > 0 ? Math.round((rentedProperties / totalProperties) * 100) : 0;
  const pendingReviews = pausedProperties + draftProperties;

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
                {publishedProperties} live listings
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
                Occupancy Rate
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {occupancyRate}%
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {rentedProperties} rented units
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success transition-transform hover:scale-105">
              <CheckCircle className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Active Users
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {totalTenants + totalLandlords}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {totalTenants} tenants, {totalLandlords} landlords
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-info/10 text-info transition-transform hover:scale-105">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Pending Reviews
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {pendingReviews}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Awaiting moderation
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning transition-transform hover:scale-105">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface PlatformActivityProps {
  totalVisits: number;
  totalApplications: number;
  className?: string;
}

export function PlatformActivity({ totalVisits, totalApplications, className }: PlatformActivityProps) {
  return (
    <Card className={cn('border-border/70 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold leading-tight flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Platform Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Calendar className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium">Visit Requests</p>
                <p className="text-xs text-muted-foreground">Scheduled by tenants</p>
              </div>
            </div>
            <Badge variant="default">{totalVisits}</Badge>
          </div>

          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-secondary/10 rounded-lg">
                <FileText className="h-4 w-4 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">Applications</p>
                <p className="text-xs text-muted-foreground">Submitted applications</p>
              </div>
            </div>
            <Badge variant="default">{totalApplications}</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface SystemHealthProps {
  status: 'healthy' | 'degraded' | 'down';
  uptime?: string;
  className?: string;
}

export function SystemHealth({ status, uptime = '99.9%', className }: SystemHealthProps) {
  const statusConfig = {
    healthy: { color: 'success', icon: CheckCircle, label: 'All Systems Operational' },
    degraded: { color: 'warning', icon: AlertTriangle, label: 'Some Services Degraded' },
    down: { color: 'error', icon: AlertTriangle, label: 'System Outage' },
  };

  const config = statusConfig[status];
  const StatusIcon = config.icon;

  return (
    <Card className={cn('border-border/70 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold leading-tight flex items-center gap-2">
          <Server className="h-4 w-4 text-primary" />
          System Health
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
          <div className={`p-2 bg-${config.color}/10 rounded-lg`}>
            <StatusIcon className={`h-4 w-4 text-${config.color}`} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">{config.label}</p>
            <p className="text-xs text-muted-foreground">Uptime: {uptime}</p>
          </div>
          <Badge variant={config.color as any}>{status}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
