'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, Calendar, Plus, Users, TrendingUp, ExternalLink, MessageSquare, Check, X, Eye } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { useVisits } from '@/features/visits/visit-service';
import { useApplications } from '@/features/applications/application-service';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { apiClient } from '@/lib/api-client';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from '@/i18n';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardMetricCard } from '@/components/dashboard/dashboard-metric-card';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { HorizontalBarChart } from '@/components/dashboard';
import { PortfolioHealth } from '@/components/features/landlord/portfolio-health';

export default function LandlordDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { openChat } = useChatWidget();
  const { visits, fetchVisits, error: visitsError, isLoading: visitsLoading, acceptVisit, declineVisit } = useVisits(user?.id || '', 'landlord');
  const { applications, fetchApplications, error: applicationsError, isLoading: applicationsLoading } = useApplications(user?.id || '', 'landlord');
  const t = useTranslations();
  const [properties, setProperties] = useState<any[]>([]);
  const [propertiesError, setPropertiesError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadProperties = useCallback(async () => {
    setPropertiesError(null);
    try {
      const result = await apiClient.properties.getMyProperties({ limit: 50 });
      setProperties(Array.isArray(result) ? result : result.data);
    } catch (error) {
      setPropertiesError(error instanceof Error ? error.message : 'Failed to load properties');
      setProperties([]);
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    await Promise.all([loadProperties(), fetchVisits(), fetchApplications()]);
    setIsLoading(false);
  }, [user?.id, loadProperties, fetchVisits, fetchApplications]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/properties')) void loadProperties();
  }), [loadProperties]);

  if (isLoading) {
    return (
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-72" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="border-border/70 shadow-sm">
                <CardContent className="p-4 sm:p-6">
                  <Skeleton variant="text" className="h-5 w-24 mb-2" />
                  <Skeleton variant="text" className="h-8 w-16" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
    );
  }

  const availableProperties = properties.filter(p => p.status === 'available').length;
  const rentedProperties = properties.filter(p => p.status === 'rented').length;
  const pausedProperties = properties.filter(p => p.status === 'paused').length;
  const draftProperties = properties.filter(p => p.status === 'draft').length;
  const pendingVisits = visits.filter(v => v.status === 'pending' || v.status === 'requested').length;
  const pendingApplications = applications.filter(a => a.status === 'pending' || a.status === 'submitted' || a.status === 'under_review').length;
  const dashboardError = propertiesError || visitsError || applicationsError;

  return (
    <div>
      <DashboardPageHeader
        title={t.common.landlord.dashboard}
        description={t.common.landlord.dashboardSubtitle}
        eyebrow="Landlord workspace"
      />

      {dashboardError ? (
        <div className="mb-6">
          <DashboardFetchError
            message={dashboardError}
            onRetry={loadDashboardData}
            isRetrying={visitsLoading || applicationsLoading || isLoading}
          />
        </div>
      ) : null}

        <div className="mb-8">
          <PortfolioHealth
            totalProperties={properties.length}
            availableProperties={availableProperties}
            rentedProperties={rentedProperties}
            pausedProperties={pausedProperties}
            draftProperties={draftProperties}
          />
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <DashboardMetricCard
            label={t.common.landlord.visitRequests}
            value={pendingVisits}
            description="Pending or requested"
            icon={Calendar}
            href="/landlord/visits"
            tone="info"
          />
          <DashboardMetricCard
            label={t.common.landlord.applications}
            value={pendingApplications}
            description="Awaiting review"
            icon={Users}
            href="/landlord/applications"
            tone="primary"
          />
        </div>

        {visits.length > 0 || applications.length > 0 ? (
          <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {visits.length > 0 && (
              <HorizontalBarChart
                title="Visit Status Distribution"
                description="Your property visit requests by status"
                items={[
                  { label: 'Pending', value: visits.filter((v) => v.status === 'pending' || v.status === 'requested').length, color: 'warning' },
                  { label: 'Accepted', value: visits.filter((v) => v.status === 'accepted').length, color: 'success' },
                  { label: 'Completed', value: visits.filter((v) => v.status === 'completed').length, color: 'info' },
                  { label: 'Cancelled', value: visits.filter((v) => v.status === 'cancelled').length, color: 'neutral' },
                ]}
              />
            )}
            {applications.length > 0 && (
              <HorizontalBarChart
                title="Application Status Distribution"
                description="Your property applications by status"
                items={[
                  { label: 'Pending', value: applications.filter((a) => a.status === 'pending' || a.status === 'submitted').length, color: 'warning' },
                  { label: 'Under Review', value: applications.filter((a) => a.status === 'under_review').length, color: 'info' },
                  { label: 'Shortlisted', value: applications.filter((a) => a.status === 'shortlisted').length, color: 'primary' },
                  { label: 'Accepted', value: applications.filter((a) => a.status === 'selected' || a.status === 'lease_signed').length, color: 'success' },
                  { label: 'Rejected', value: applications.filter((a) => a.status === 'rejected' || a.status === 'withdrawn').length, color: 'neutral' },
                ]}
              />
            )}
          </div>
        ) : null}

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Visit Requests */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold leading-tight">{t.common.landlord.recentVisitRequests}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/landlord/visits">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {visits.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.landlord.noVisitRequests}
                </div>
              ) : (
                <div className="space-y-4">
                  {visits.slice(0, 3).map((visit) => (
                    <div key={visit.id} className="flex items-start justify-between p-3 bg-muted rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm mb-1 leading-tight truncate">
                          {visit.property?.title || `Property #${visit.propertyId}`}
                        </p>
                        <p className="text-xs text-muted-foreground leading-relaxed truncate">
                          {visit.property?.address || 'Unknown location'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {new Date(visit.requestedDate).toLocaleDateString()} at {visit.requestedTime}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={getStatusBadgeVariant(visit.status)}
                        >
                          {visit.status}
                        </Badge>
                        <div className="flex gap-1">
                          {visit.status === 'pending' && (
                            <>
                              <Button variant="ghost" size="icon" onClick={() => acceptVisit(visit.id)} aria-label={`Accept visit request for ${visit.property?.title || 'property'}`}>
                                <Check className="h-4 w-4 text-success" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => declineVisit(visit.id)} aria-label={`Decline visit request for ${visit.property?.title || 'property'}`}>
                                <X className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          )}
                          <Button variant="ghost" size="icon" asChild aria-label="View property">
                            <Link href={`/property-detail?id=${visit.propertyId}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Applications */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold leading-tight">{t.common.landlord.recentApplications}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/landlord/applications">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {applications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.landlord.noApplications}
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.slice(0, 3).map((app) => (
                    <div key={app.id} className="flex items-start justify-between p-3 bg-muted rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm mb-1 leading-tight truncate">
                          {app.property?.title || `Property #${app.propertyId}`}
                        </p>
                        <p className="text-xs text-muted-foreground leading-relaxed truncate">
                          {app.property?.address || 'Unknown location'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          Applied on {new Date(app.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={getStatusBadgeVariant(app.status)}
                        >
                          {app.status}
                        </Badge>
                        <div className="flex gap-1">
                          {app.status === 'submitted' && (
                            <Button variant="ghost" size="icon" asChild aria-label="View application">
                              <Link href={`/landlord/applications?propertyId=${app.propertyId}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" asChild aria-label="View property">
                            <Link href={`/property-detail?id=${app.propertyId}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Add Property CTA */}
        <Card className="mt-8 bg-primary/5 border-primary/20 shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1 leading-tight">
                  {t.common.landlord.listNewProperty}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {t.common.landlord.listNewPropertyDesc}
                </p>
              </div>
              <Button size="lg" asChild>
                <Link href="/landlord/properties">
                  <Plus className="h-5 w-5 mr-2" />
                  {t.common.landlord.addProperty}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
  );
}
