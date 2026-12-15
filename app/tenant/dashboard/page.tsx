'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Heart, Calendar, FileText, MapPin, Search, ExternalLink, MessageSquare, X, Pencil, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useVisits } from '@/features/visits/visit-service';
import { useApplications } from '@/features/applications/application-service';
import { useFavourites } from '@/features/favourites/favourite-context';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useCallback, useEffect, useState } from 'react';
import type { RentalApplication, VisitRequest } from '@/types';
import { useTranslations } from '@/i18n';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardMetricCard } from '@/components/dashboard/dashboard-metric-card';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { HorizontalBarChart } from '@/components/dashboard';
import { RentalJourneyProgress } from '@/components/features/tenant/rental-journey-progress';

export default function TenantDashboardPage() {
  const { user } = useAuth();
  const { visits, fetchVisits, error: visitsError, isLoading: visitsLoading } = useVisits(user?.id || '', 'tenant');
  const { applications, fetchApplications, error: applicationsError, isLoading: applicationsLoading } = useApplications(user?.id || '', 'tenant');
  const { favourites, isLoading: isFavouritesLoading } = useFavourites();
  const { openChat } = useChatWidget();
  const t = useTranslations();
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    await Promise.all([fetchVisits(), fetchApplications()]);
    setIsLoading(false);
  }, [user?.id, fetchVisits, fetchApplications]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  if (isLoading || isFavouritesLoading) {
    return (
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-64 mb-2" />
            <Skeleton variant="text" className="h-5 w-96" />
          </div>
          <div className="mb-6">
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 mb-8">
            {[1, 2, 3].map((i) => (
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

  const pendingVisits = visits.filter((visit: VisitRequest) =>
    visit.status === 'pending' || visit.status === 'accepted' || visit.status === 'requested'
  ).length;
  const pendingApplications = applications.filter((application: RentalApplication) =>
    application.status === 'submitted' || application.status === 'under_review' || application.status === 'shortlisted'
  ).length;
  const hasActiveLease = applications.some((application: RentalApplication) =>
    application.status === 'selected' || application.status === 'lease_signed'
  );
  const dashboardError = visitsError || applicationsError;

  return (
    <div>
      <DashboardPageHeader
        title={`${t.common.dashboard.welcome}, ${user?.name || 'Tenant'}!`}
        description="Track your saved homes, visit requests, and rental applications."
        eyebrow="Tenant workspace"
      />

      {dashboardError ? (
        <div className="mb-6">
          <DashboardFetchError
            message={dashboardError}
            onRetry={loadDashboardData}
            isRetrying={visitsLoading || applicationsLoading}
          />
        </div>
      ) : null}

      <div className="mb-6">
        <RentalJourneyProgress
          savedCount={favourites.length}
          pendingVisitsCount={pendingVisits}
          pendingApplicationsCount={pendingApplications}
          hasActiveLease={hasActiveLease}
        />
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
        <DashboardMetricCard
          label={t.common.nav.saved}
          value={favourites.length}
          description="Homes ready to revisit"
          icon={Heart}
          href="/tenant/favourites"
          tone="danger"
        />
        <DashboardMetricCard
          label={t.common.nav.visitRequests}
          value={pendingVisits}
          description="Pending or confirmed"
          icon={Calendar}
          href="/tenant/visits"
          tone="info"
        />
        <DashboardMetricCard
          label={t.common.nav.applications}
          value={pendingApplications}
          description="Awaiting next action"
          icon={FileText}
          href="/tenant/applications"
          tone="primary"
        />
      </div>

      {visits.length > 0 || applications.length > 0 ? (
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visits.length > 0 && (
            <HorizontalBarChart
              title="Visit Status Distribution"
              description="Your visit requests by status"
              items={[
                { label: 'Pending', value: visits.filter((v: VisitRequest) => v.status === 'pending' || v.status === 'requested').length, color: 'warning' },
                { label: 'Accepted', value: visits.filter((v: VisitRequest) => v.status === 'accepted').length, color: 'success' },
                { label: 'Completed', value: visits.filter((v: VisitRequest) => v.status === 'completed').length, color: 'info' },
                { label: 'Cancelled', value: visits.filter((v: VisitRequest) => v.status === 'cancelled').length, color: 'neutral' },
              ]}
            />
          )}
          {applications.length > 0 && (
            <HorizontalBarChart
              title="Application Status Distribution"
              description="Your rental applications by status"
              items={[
                { label: 'Submitted', value: applications.filter((a: RentalApplication) => a.status === 'submitted').length, color: 'warning' },
                { label: 'Under Review', value: applications.filter((a: RentalApplication) => a.status === 'under_review').length, color: 'info' },
                { label: 'Shortlisted', value: applications.filter((a: RentalApplication) => a.status === 'shortlisted').length, color: 'primary' },
                { label: 'Selected', value: applications.filter((a: RentalApplication) => a.status === 'selected' || a.status === 'lease_signed').length, color: 'success' },
                { label: 'Rejected', value: applications.filter((a: RentalApplication) => a.status === 'rejected' || a.status === 'withdrawn').length, color: 'neutral' },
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
                <CardTitle className="text-base font-semibold leading-tight">{t.common.dashboard.recentVisits}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tenant/visits">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {visits.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.dashboard.noVisits}
                </div>
              ) : (
                <div className="space-y-4">
                  {visits.slice(0, 3).map((visit: VisitRequest) => (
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
                          {visit.property && visit.property.landlord && (
                            <Button variant="ghost" size="icon" onClick={() => openChat(visit.property!.landlord!.id, visit.propertyId)} aria-label="Message landlord">
                              <MessageSquare className="h-4 w-4" />
                            </Button>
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
                <CardTitle className="text-base font-semibold leading-tight">{t.common.dashboard.applications}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tenant/applications">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {applications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.dashboard.noApplications}
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.slice(0, 3).map((app: RentalApplication) => (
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
                          {app.property && app.property.landlord && (app.status === 'submitted' || app.status === 'under_review' || app.status === 'shortlisted') && (
                            <Button variant="ghost" size="icon" onClick={() => openChat(app.property!.landlord!.id, app.propertyId)} aria-label="Message landlord">
                              <MessageSquare className="h-4 w-4" />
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

        {/* Browse CTA */}
        <Card className="mt-8 bg-primary/5 border-primary/20 shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1 leading-tight">
                  {t.common.dashboard.readyToFind}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {t.common.dashboard.browseProperties}
                </p>
              </div>
              <Button asChild size="lg">
                <Link href="/properties">
                  <MapPin className="h-5 w-5 mr-2" />
                  {t.common.nav.browse}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
  );
}
