'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Building2,
  Eye,
  CheckCircle,
  XCircle,
  AlertTriangle,
  TrendingUp,
  Clock,
  ShieldCheck,
  ArrowRight,
  FileText,
  Activity,
} from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { useState, useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardMetricCard } from '@/components/dashboard/dashboard-metric-card';
import { DashboardDistribution } from '@/components/dashboard/dashboard-distribution';
import { HorizontalBarChart } from '@/components/dashboard';
import { ModerationQueue } from '@/components/features/moderator/moderation-queue';
import { ModerationQualitySignals } from '@/components/features/moderator/moderation-quality-signals';

export default function ModeratorDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [metrics, setMetrics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      clearCache();
      const data = await apiClient.admin.getMetrics();
      setMetrics(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load metrics';
      setFetchError(message);
      showToast('error', 'Failed to load metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const pausedAndDraft = (metrics?.properties?.paused || 0) + (metrics?.properties?.draft || 0);

  return (
    <div>
      <DashboardPageHeader
        title="Moderator Dashboard"
        description="Monitor and moderate platform content to ensure quality and compliance."
        eyebrow="Moderation workspace"
        actions={
          <Button asChild>
            <Link href="/moderator/properties">
              <Eye className="mr-2 h-4 w-4" />
              Open moderation queue
            </Link>
          </Button>
        }
      />

          {fetchError ? (
            <div className="mb-6">
              <DashboardFetchError
                message={fetchError}
                onRetry={fetchMetrics}
                isRetrying={isLoading}
              />
            </div>
          ) : null}

          {/* Moderation Queue Metrics */}
          <div className="mb-8">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {[1, 2, 3, 4].map((i) => (
                  <Card key={i} className="border-border/70 shadow-sm">
                    <CardContent className="p-4 sm:p-5">
                      <Skeleton className="h-4 w-24 mb-2" />
                      <Skeleton className="h-8 w-16" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <ModerationQueue
                pendingReviews={pausedAndDraft}
                reviewedToday={metrics?.properties?.published || 0}
                rejectedToday={metrics?.properties?.archived || 0}
                avgReviewTime="2h"
              />
            )}
          </div>

          {/* Quality Signals */}
          <div className="mb-8">
            {isLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-4">
                    <Skeleton className="h-6 w-32 mb-4" />
                    <Skeleton className="h-20 w-full" />
                  </CardContent>
                </Card>
                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-4">
                    <Skeleton className="h-6 w-32 mb-4" />
                    <Skeleton className="h-20 w-full" />
                  </CardContent>
                </Card>
              </div>
            ) : (
              <ModerationQualitySignals
                flaggedContent={0}
                reportsReceived={0}
                resolvedToday={metrics?.properties?.published || 0}
                qualityScore={95}
                trend="improving"
              />
            )}
          </div>

          {/* Platform Overview Metrics */}
          <div className="mb-8">
            <HorizontalBarChart
              title="Moderation Inventory"
              description="Current listing distribution available to moderation"
              items={[
                { label: 'Published', value: metrics?.properties?.published || 0, color: 'success' },
                { label: 'Paused / Draft', value: pausedAndDraft, color: 'warning' },
                { label: 'Rented', value: metrics?.properties?.rented || 0, color: 'info' },
              ]}
            />
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <Card className="border-border/70 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-primary" />
                  Property Moderation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Review and moderate property listings to ensure they meet platform standards.
                </p>
                <Link href="/moderator/properties">
                  <Button className="w-full">
                    Moderate Properties
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="border-border/70 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  Catalog Review
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Search paused, published, rented, and archived listings from the moderation queue.
                </p>
                <Link href="/moderator/properties">
                  <Button variant="outline" className="w-full">
                    Browse Catalog
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Moderation Activity Overview */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Moderation Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 dark:bg-emerald-900/20 rounded-lg">
                      <CheckCircle className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Properties Published</p>
                      <p className="text-xs text-muted-foreground">Live on platform</p>
                    </div>
                  </div>
                  <Badge variant="success">{metrics?.properties?.published || 0}</Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                      <Building2 className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Total Properties</p>
                      <p className="text-xs text-muted-foreground">All listings</p>
                    </div>
                  </div>
                  <Badge variant="default">{metrics?.properties?.total || 0}</Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 dark:bg-amber-900/20 rounded-lg">
                      <Clock className="h-4 w-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Pending Reviews</p>
                      <p className="text-xs text-muted-foreground">Awaiting moderation</p>
                    </div>
                  </div>
                  <Badge variant="warning">{pausedAndDraft}</Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-100 dark:bg-red-900/20 rounded-lg">
                      <XCircle className="h-4 w-4 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Archived</p>
                      <p className="text-xs text-muted-foreground">Removed from platform</p>
                    </div>
                  </div>
                  <Badge variant="error">{metrics?.properties?.archived || 0}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
  );
}
