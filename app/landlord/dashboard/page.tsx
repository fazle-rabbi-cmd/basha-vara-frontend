'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, Calendar, Plus, Users, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { useVisits } from '@/features/visits/visit-service';
import { useApplications } from '@/features/applications/application-service';
import { apiClient } from '@/lib/api-client';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useTranslations } from '@/i18n';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

export default function LandlordDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { visits, fetchVisits } = useVisits(user?.id || '', 'landlord');
  const { applications, fetchApplications } = useApplications(user?.id || '', 'landlord');
  const t = useTranslations();
  const [properties, setProperties] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [visitsWithProperties, setVisitsWithProperties] = useState<any[]>([]);
  const [applicationsWithProperties, setApplicationsWithProperties] = useState<any[]>([]);
  const hasLoadedRef = useRef(false);

  const loadProperties = useCallback(async () => {
    try {
      const result = await apiClient.properties.getMyProperties({ limit: 50 });
      setProperties(Array.isArray(result) ? result : result.data);
    } catch {
      setProperties([]);
    }
  }, []);

  useEffect(() => {
    if (user?.id && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      setIsLoading(true);
      Promise.all([
        loadProperties(),
        fetchVisits(),
        fetchApplications(),
      ]).finally(() => {
        setIsLoading(false);
      });
    }
  }, [user?.id, fetchVisits, fetchApplications, loadProperties]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/properties')) void loadProperties();
  }), [loadProperties]);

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
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-72" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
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
  const pendingVisits = visits.filter(v => v.status === 'pending' || v.status === 'requested').length;
  const pendingApplications = applications.filter(a => a.status === 'pending' || a.status === 'submitted' || a.status === 'under_review').length;

  return (
    <div>
      {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {t.common.landlord.dashboard}
            </h1>
            <p className="text-muted-foreground">
              {t.common.landlord.dashboardSubtitle}
            </p>
          </div>

        {/* Stats Cards - Clickable */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Link href="/landlord/properties" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.landlord.totalProperties}</p>
                    <p className="text-xl sm:text-2xl lg:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{properties.length}</p>
                  </div>
                  <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/landlord/properties" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.landlord.availableUnits}</p>
                    <p className="text-xl sm:text-2xl lg:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{availableProperties}</p>
                  </div>
                  <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <TrendingUp className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/landlord/visits" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.landlord.visitRequests}</p>
                    <p className="text-xl sm:text-2xl lg:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{pendingVisits}</p>
                  </div>
                  <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Calendar className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/landlord/applications" className="group">
            <Card className="rounded-2xl border-border/80 shadow-xs hover:shadow-md transition-all hover:border-primary/50 hover:-translate-y-0.5 cursor-pointer h-full">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t.common.landlord.applications}</p>
                    <p className="text-xl sm:text-2xl lg:text-3xl font-black text-foreground tracking-tight group-hover:text-primary transition-colors">{pendingApplications}</p>
                  </div>
                  <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Users className="h-5 w-5 sm:h-6 sm:w-6" />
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
                <CardTitle>{t.common.landlord.recentVisitRequests}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/landlord/visits">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {visitsWithProperties.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.landlord.noVisitRequests}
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
                <CardTitle>{t.common.landlord.recentApplications}</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/landlord/applications">{t.common.dashboard.viewAll}</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {applicationsWithProperties.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t.common.landlord.noApplications}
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

        {/* Add Property CTA */}
        <Card className="mt-8 bg-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1">
                  {t.common.landlord.listNewProperty}
                </h3>
                <p className="text-muted-foreground">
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
