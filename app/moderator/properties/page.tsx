'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Building2,
  Search,
  Filter,
  Eye,
  CheckCircle,
  XCircle,
  Pause,
  MapPin,
  Calendar,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { ListingStatus, Property } from '@/types';
import { ModeratorRoute } from '@/features/auth/protected-route';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { PullToRefreshIndicator } from '@/components/shared/pull-to-refresh-indicator';
import { Pagination } from '@/components/ui/pagination';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useSearchParams } from 'next/navigation';

const MODERATOR_PAGE_SIZES = [12, 24, 48] as const;

function ModeratorPropertiesContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 12,
    allowedLimits: MODERATOR_PAGE_SIZES,
  });

  const searchQuery = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || 'all';

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchProperties = useCallback(async () => {
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      clearCache();
      const res = await apiClient.admin.getProperties(
        {
          page,
          limit,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery || undefined,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;
      setProperties(res.data);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
      });
    } catch (error: any) {
      if (error?.name === 'AbortError' || !req.isCurrent()) return;
      const msg = error instanceof Error ? error.message : 'Failed to load properties';
      setFetchError(msg);
      showToast('error', 'Failed to load properties');
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [beginRequest, page, limit, statusFilter, searchQuery, showToast]);

  const { isPulling, pullDistance, isRefreshing } = usePullToRefresh({
    onRefresh: fetchProperties,
    threshold: 80,
  });

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next === searchQuery) return;
      updateQueryParams({ search: next || undefined, page: 1 }, 'replace');
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, updateQueryParams]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const handleUpdateStatus = async (propertyId: string, newStatus: ListingStatus) => {
    try {
      await apiClient.admin.updatePropertyStatus(propertyId, newStatus);
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyId ? { ...p, status: newStatus } : p)),
      );
      showToast('success', `Property status updated to ${newStatus}`);
    } catch (error: any) {
      showToast('error', error.message || 'Failed to update property status');
    }
  };

  const getStatusBadgeVariant = (status: string): 'error' | 'success' | 'default' | 'secondary' | 'warning' => {
    switch (status?.toLowerCase()) {
      case 'available':
      case 'published':
        return 'success';
      case 'paused':
        return 'warning';
      case 'draft':
        return 'default';
      case 'rented':
        return 'success';
      case 'archived':
        return 'error';
      default:
        return 'secondary';
    }
  };

  return (
    <ModeratorRoute>
      <PullToRefreshIndicator
        pullDistance={pullDistance}
        isPulling={isPulling}
        isRefreshing={isRefreshing}
        threshold={80}
      />
      <PageLayout>
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <a href="/moderator/dashboard" className="hover:text-primary transition-colors">
                  Moderator Console
                </a>
                <span>/</span>
                <span className="text-foreground font-medium">Property Moderation</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Property Moderation
              </h1>
              <p className="text-muted-foreground mt-1 text-sm md:text-base">
                Review and manage property listings to ensure quality and compliance.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={fetchProperties} disabled={isLoading} className="hidden sm:flex">
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {/* Filter Bar */}
          <Card ref={resultsTopRef} className="mb-8 border-border/70 shadow-sm">
            <CardContent className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by title, area, or address..."
                    className="pl-9"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        updateQueryParams({ search: searchInput.trim() || undefined, page: 1 });
                      }
                    }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                  <select
                    value={statusFilter}
                    onChange={(e) => updateQueryParams({ status: e.target.value === 'all' ? undefined : e.target.value, page: 1 })}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="all">All Status</option>
                    <option value="draft">Draft</option>
                    <option value="available">Published</option>
                    <option value="paused">Paused</option>
                    <option value="rented">Rented</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Properties Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              [1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="border-border/70 shadow-sm">
                  <Skeleton className="h-48 w-full" />
                  <CardContent className="p-4 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-8 w-full" />
                  </CardContent>
                </Card>
              ))
            ) : fetchError ? (
              <div className="col-span-full rounded-lg border border-destructive/30 bg-card p-8 text-center">
                <AlertCircle className="h-10 w-10 text-destructive mx-auto mb-3" />
                <p className="font-medium text-foreground mb-3">{fetchError}</p>
                <Button variant="outline" size="sm" onClick={fetchProperties}>
                  Try Again
                </Button>
              </div>
            ) : properties.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No properties found</p>
              </div>
            ) : (
              properties.map((property) => (
                <Card key={property.id} className="border-border/70 shadow-sm overflow-hidden">
                  {property.photos && property.photos.length > 0 && (
                    <div className="relative h-48 bg-muted">
                      <img
                        src={property.photos[0].url}
                        alt={property.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2">
                        <Badge variant={getStatusBadgeVariant(property.status)}>
                          {property.status}
                        </Badge>
                      </div>
                    </div>
                  )}
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-lg mb-2 line-clamp-2">{property.title}</h3>
                    <div className="space-y-2 text-sm text-muted-foreground mb-4">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        <span className="truncate">{property.area}, {property.city}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(property.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {(property.status as string) === 'draft' && (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => handleUpdateStatus(property.id, 'available')}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Publish
                        </Button>
                      )}
                      {property.status === 'available' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => handleUpdateStatus(property.id, 'paused')}
                          >
                            <Pause className="h-4 w-4 mr-1" />
                            Pause
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="flex-1"
                            onClick={() => handleUpdateStatus(property.id, 'archived')}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Archive
                          </Button>
                        </>
                      )}
                      {property.status === 'paused' && (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => handleUpdateStatus(property.id, 'available')}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Publish
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => window.open(`/property-detail?id=${property.id}`, '_blank')}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <Pagination
            page={pagination.page || page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={limit}
            onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
            pageSizeOptions={[...MODERATOR_PAGE_SIZES]}
            itemLabel="properties"
            isLoading={isLoading}
            scrollTargetRef={resultsTopRef}
            ariaLabel="Moderator properties pagination"
          />
        </div>
      </PageLayout>
    </ModeratorRoute>
  );
}

export default function ModeratorPropertiesPage() {
  return (
    <Suspense fallback={
      <ModeratorRoute>
        <PageLayout>
          <div className="container mx-auto px-4 py-8">
            <Skeleton className="h-10 w-64 mb-6" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="p-4"><Skeleton className="h-48 w-full" /></Card>
              ))}
            </div>
          </div>
        </PageLayout>
      </ModeratorRoute>
    }>
      <ModeratorPropertiesContent />
    </Suspense>
  );
}
