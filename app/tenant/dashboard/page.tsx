'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Heart, Calendar, FileText, MapPin, Search } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useVisits } from '@/features/visits/visit-service';
import { useApplications } from '@/features/applications/application-service';
import { useFavourites } from '@/features/favourites/favourite-service';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useEffect, useState, useRef } from 'react';
import { TenantRoute } from '@/features/auth/protected-route';
import { apiClient } from '@/lib/api-client';
import { useTranslations } from '@/i18n';

export default function TenantDashboardPage() {
  const { user } = useAuth();
  const { visits, fetchVisits } = useVisits(user?.id || '', 'tenant');
  const { applications, fetchApplications } = useApplications(user?.id || '', 'tenant');
  const { favourites, fetchFavourites } = useFavourites(user?.id || '', user?.role || '');
  const t = useTranslations();
  const [isLoading, setIsLoading] = useState(true);
  const [visitsWithProperties, setVisitsWithProperties] = useState<any[]>([]);
  const [applicationsWithProperties, setApplicationsWithProperties] = useState<any[]>([]);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (user?.id && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      Promise.all([
        fetchVisits(),
        fetchApplications(),
        fetchFavourites(),
      ]).finally(() => {
        setIsLoading(false);
      });
    }
  }, [user?.id, fetchVisits, fetchApplications, fetchFavourites]);

  // Fetch property details for visits
  useEffect(() => {
    const fetchPropertyDetails = async () => {
      const visitsWithProps = await Promise.all(
        visits.map(async (visit) => {
          try {
            const property = await apiClient.properties.getById(visit.propertyId);
            return { ...visit, property };
          } catch {
            return { ...visit, property: null };
          }
        })
      );
      setVisitsWithProperties(visitsWithProps);
    };

    if (visits.length > 0) {
      fetchPropertyDetails();
    }
  }, [visits]);

  // Fetch property details for applications
  useEffect(() => {
    const fetchPropertyDetails = async () => {
      const applicationsWithProps = await Promise.all(
        applications.map(async (app) => {
          try {
            const property = await apiClient.properties.getById(app.propertyId);
            return { ...app, property };
          } catch {
            return { ...app, property: null };
          }
        })
      );
      setApplicationsWithProperties(applicationsWithProps);
    };

    if (applications.length > 0) {
      fetchPropertyDetails();
    }
  }, [applications]);

  if (isLoading) {
    return (
      <PageLayout>
        <div className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-64 mb-2" />
            <Skeleton variant="text" className="h-5 w-96" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton variant="text" className="h-5 w-24 mb-2" />
                  <Skeleton variant="text" className="h-8 w-16" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </PageLayout>
    );
  }

  const pendingVisits = visits.filter(v => v.status === 'pending' || v.status === 'confirmed').length;
  const pendingApplications = applications.filter(a => a.status === 'pending' || a.status === 'shortlisted').length;

  return (
    <TenantRoute>
      <PageLayout>
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {t.common.dashboard.welcome}, {user?.name}!
            </h1>
            <p className="text-muted-foreground">
              Here&apos;s what&apos;s happening with your rental journey
            </p>
          </div>

        {/* Stats Cards - Clickable */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Link href="/tenant/favourites" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.nav.saved}</p>
                    <p className="text-2xl sm:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{favourites.length}</p>
                  </div>
                  <div className="h-11 w-11 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Heart className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/tenant/visits" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.nav.visitRequests}</p>
                    <p className="text-2xl sm:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{pendingVisits}</p>
                  </div>
                  <div className="h-11 w-11 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Calendar className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/tenant/applications" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.nav.applications}</p>
                    <p className="text-2xl sm:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{pendingApplications}</p>
                  </div>
                  <div className="h-11 w-11 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <FileText className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/properties" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.nav.browse}</p>
                    <p className="text-xs font-bold text-teal-600 dark:text-teal-400 group-hover:text-primary transition-colors">
                      {t.common.nav.browse} →
                    </p>
                  </div>
                  <div className="h-11 w-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Search className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Visit Requests */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.common.dashboard.recentVisits}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tenant/visits">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {visitsWithProperties.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.dashboard.noVisits}
                </div>
              ) : (
                <div className="space-y-4">
                  {visitsWithProperties.slice(0, 3).map((visit) => (
                    <div key={visit.id} className="flex items-start justify-between p-3 bg-muted rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-foreground text-sm mb-1">
                          {visit.property?.title || `Property #${visit.propertyId}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {visit.property?.address || 'Unknown location'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(visit.requestedDate).toLocaleDateString()} at {visit.requestedTime}
                        </p>
                      </div>
                      <Badge
                        variant={getStatusBadgeVariant(visit.status)}
                      >
                        {visit.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Applications */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.common.dashboard.applications}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tenant/applications">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {applicationsWithProperties.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.dashboard.noApplications}
                </div>
              ) : (
                <div className="space-y-4">
                  {applicationsWithProperties.slice(0, 3).map((app) => (
                    <div key={app.id} className="flex items-start justify-between p-3 bg-muted rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-foreground text-sm mb-1">
                          {app.property?.title || `Property #${app.propertyId}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {app.property?.address || 'Unknown location'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Applied on {new Date(app.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge
                        variant={getStatusBadgeVariant(app.status)}
                      >
                        {app.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Browse CTA */}
        <Card className="mt-8 bg-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1">
                  {t.common.dashboard.readyToFind}
                </h3>
                <p className="text-muted-foreground">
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
    </PageLayout>
    </TenantRoute>
  );
}
