'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  ShieldCheck,
  Building2,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Eye,
  ArrowRight,
  TrendingUp,
  FileText,
  UserCheck,
  Ban,
  Calendar,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { apiClient } from '@/lib/api-client';
import { formatCurrency } from '@/lib/utils';
import { useState, useEffect, useCallback } from 'react';
import { Property } from '@/types';
import { mutationMatchesResource, subscribeToApiMutations } from '@/lib/app-mutation-events';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardMetricCard } from '@/components/dashboard/dashboard-metric-card';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { DashboardDistribution } from '@/components/dashboard/dashboard-distribution';
import { HorizontalBarChart, DonutChart } from '@/components/dashboard';
import { PlatformOverview, PlatformActivity, SystemHealth } from '@/components/features/admin';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isModerator = user?.roles?.includes('moderator');
  const isAdmin = user?.roles?.includes('admin') || user?.roles?.includes('super_admin');
  const canAccess = isModerator || isAdmin;
  const [isLoading, setIsLoading] = useState(true);
  const [properties, setProperties] = useState<Property[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState({
    totalProperties: 0,
    publishedProperties: 0,
    pausedProperties: 0,
    draftProperties: 0,
    rentedProperties: 0,
    totalTenants: 0,
    totalLandlords: 0,
    totalVisits: 0,
    totalApplications: 0,
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const [metricsData, propsRes] = await Promise.all([
        apiClient.admin.getMetrics(),
        apiClient.admin.getProperties({ limit: 10 }),
      ]);

      setProperties(Array.isArray(propsRes) ? propsRes : propsRes.data);
      setMetrics({
      totalProperties: metricsData.properties.total,
      publishedProperties: metricsData.properties.published,
      pausedProperties: metricsData.properties.paused,
      draftProperties: metricsData.properties.draft || 0,
      rentedProperties: metricsData.properties.rented || 0,
      totalTenants: metricsData.users.tenants,
      totalLandlords: metricsData.users.landlords,
      totalVisits: metricsData.visits.total,
        totalApplications: metricsData.applications.total,
      });
    } catch (error) {
      setFetchError(error instanceof Error ? error.message : 'Failed to load dashboard data');
      showToast('error', 'Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
    return subscribeToApiMutations(({ endpoint }) => {
      if (
        mutationMatchesResource(endpoint, 'admin')
        || mutationMatchesResource(endpoint, 'properties')
        || mutationMatchesResource(endpoint, 'visits')
        || mutationMatchesResource(endpoint, 'applications')
      ) {
        void loadData();
      }
    });
  }, [loadData]);

  const handleApprove = async (propertyId: string, title: string) => {
    try {
      await apiClient.admin.updatePropertyStatus(propertyId, 'available');
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyId ? { ...p, status: 'available' } : p)),
      );
      showToast('success', `Listing "${title}" approved and published to live catalog!`);
    } catch {
      showToast('error', 'Failed to approve property.');
    }
  };

  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [propertyToSuspend, setPropertyToSuspend] = useState<{ id: string; title: string } | null>(null);

  const handleSuspendClick = (propertyId: string, title: string) => {
    setPropertyToSuspend({ id: propertyId, title });
    setSuspendDialogOpen(true);
  };

  const handleConfirmSuspend = async () => {
    if (!propertyToSuspend) return;
    try {
      await apiClient.admin.updatePropertyStatus(propertyToSuspend.id, 'paused');
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyToSuspend.id ? { ...p, status: 'paused' } : p)),
      );
      showToast('error', `Listing "${propertyToSuspend.title}" has been paused/suspended.`);
    } catch {
      showToast('error', 'Failed to suspend property.');
    } finally {
      setSuspendDialogOpen(false);
      setPropertyToSuspend(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-64 mb-2" />
            <Skeleton variant="text" className="h-5 w-80" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton variant="text" className="h-4 w-28 mb-3" />
                  <Skeleton variant="text" className="h-8 w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
    );
  }

  return (
    <>
    <div>
        <DashboardPageHeader
          eyebrow={isModerator ? 'Moderator console' : 'Admin console'}
          title={isModerator ? 'Content Moderation Hub' : 'Marketplace Control Hub'}
          description={isModerator
            ? 'Live operational metrics and listing moderation for content quality assurance.'
            : 'Live operational metrics, listing moderation, user management, permissions, and platform telemetry.'}
          actions={
            <>
              <Button variant="outline" asChild size="sm">
                <Link href="/admin/properties">
                  <Building2 className="mr-1.5 h-4 w-4" />
                  Moderation Queue
                </Link>
              </Button>
              {isAdmin && (
                <>
                  <Button variant="outline" asChild size="sm">
                    <Link href="/admin/users">
                      <Users className="mr-1.5 h-4 w-4" />
                      Manage Users
                    </Link>
                  </Button>
                  <Button variant="outline" asChild size="sm">
                    <Link href="/admin/permissions">
                      <Settings className="mr-1.5 h-4 w-4" />
                      Permissions
                    </Link>
                  </Button>
                </>
              )}
            </>
          }
        />

        {fetchError ? (
          <div className="mb-6">
            <DashboardFetchError
              message={fetchError}
              onRetry={loadData}
              isRetrying={isLoading}
            />
          </div>
        ) : null}

        {/* Platform Overview Metrics */}
        <div className="mb-8">
          <PlatformOverview
            totalProperties={metrics.totalProperties}
            publishedProperties={metrics.publishedProperties}
            pausedProperties={metrics.pausedProperties}
            draftProperties={metrics.draftProperties}
            rentedProperties={metrics.rentedProperties}
            totalTenants={metrics.totalTenants}
            totalLandlords={metrics.totalLandlords}
            totalVisits={metrics.totalVisits}
            totalApplications={metrics.totalApplications}
          />
        </div>

        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <HorizontalBarChart
            title="Property Inventory Status"
            description="Current listings across verified property states"
            items={[
              { label: 'Published', value: metrics.publishedProperties, color: 'success' },
              { label: 'Paused', value: metrics.pausedProperties, color: 'warning' },
              { label: 'Draft', value: metrics.draftProperties, color: 'neutral' },
              { label: 'Rented', value: metrics.rentedProperties, color: 'info' },
            ]}
          />
          <DonutChart
            title="Platform Role Distribution"
            description="Current registered role assignments"
            items={[
              { label: 'Tenants', value: metrics.totalTenants, color: 'primary' },
              { label: 'Landlords', value: metrics.totalLandlords, color: 'info' },
            ]}
          />
        </div>

        {/* Main Content Grid: Moderation Queue Preview & Platform Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Moderation Queue Table */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Listing Moderation Queue</CardTitle>
                  <CardDescription>
                    Review property submissions before they appear in public search
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/admin/properties" className="flex items-center gap-1 text-primary">
                    <span>View all</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border overflow-x-auto">
                  {properties.slice(0, 5).map((prop) => (
                    <div
                      key={prop.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/40 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground text-sm sm:text-base truncate">
                            {prop.title}
                          </span>
                          <Badge
                            variant={prop.status === 'available' ? 'success' : 'warning'}
                          >
                            {prop.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {prop.propertyType} • {prop.area}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Monthly Rent: <span className="font-medium text-foreground">{formatCurrency(prop.rent || 0)}</span> | 
                          {prop.bedrooms} Bed • {prop.bathrooms} Bath • {prop.size || 'N/A'} sqft
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/property-detail?id=${prop.id}`}>
                            <Eye className="h-4 w-4 mr-1" />
                            Inspect
                          </Link>
                        </Button>
                        {prop.status !== 'available' ? (
                          <Button
                            size="sm"
                            onClick={() => handleApprove(prop.id, prop.title)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        ) : (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleSuspendClick(prop.id, prop.title)}
                          >
                            <Ban className="h-4 w-4 mr-1" />
                            Suspend
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {properties.length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      No listings in queue.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Platform Activity & System Health */}
          <div className="space-y-6">
            <PlatformActivity
              totalVisits={metrics.totalVisits}
              totalApplications={metrics.totalApplications}
            />
            <SystemHealth status="healthy" uptime="99.9%" />
            <Card className="border-border/70 shadow-sm">
              <CardContent className="p-4">
                <Button variant="outline" className="w-full text-xs" asChild>
                  <Link href="/properties">
                    Browse Public Catalog as Visitor
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Suspend Confirmation Dialog */}
      <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend Property Listing</DialogTitle>
            <DialogDescription>
              Are you sure you want to suspend "{propertyToSuspend?.title}"? This will remove it from the live catalog.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSuspendDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmSuspend}
            >
              Suspend Listing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
