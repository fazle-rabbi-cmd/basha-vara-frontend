'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '@/components/ui/pagination';
import { ArrowRight, Heart, RefreshCw, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useFavourites } from '@/features/favourites/favourite-service';
import { apiClient, clearCache } from '@/lib/api-client';
import { Property } from '@/types';
import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { PropertyCard } from '@/components/shared/property-card';
import { PropertyCardSkeleton } from '@/components/shared/property-card-skeleton';
import { TenantRoute } from '@/features/auth/protected-route';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';

const FAVOURITE_PAGE_SIZES = [12, 24, 48] as const;

function TenantFavouritesContent() {
  const { user } = useAuth();
  const { toggleFavourite } = useFavourites(user?.id || '', user?.role || '');
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 12,
    allowedLimits: FAVOURITE_PAGE_SIZES,
  });

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadFavourites = useCallback(async () => {
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    clearCache();
    try {
      const res = await apiClient.favourites.getMyFavourites(
        { page, limit },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;

      if (res.data.length === 0 && page > 1 && res.total > 0) {
        updateQueryParams({ page: Math.max(1, res.totalPages || page - 1) }, 'replace');
        return;
      }

      setProperties(res.data);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
      });
      setHasLoadedOnce(true);
    } catch (err: any) {
      if (err?.name === 'AbortError' || !req.isCurrent()) return;
      setFetchError(err instanceof Error ? err.message : 'Failed to load saved properties');
      setProperties([]);
      setHasLoadedOnce(true);
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [beginRequest, page, limit, updateQueryParams]);

  useEffect(() => {
    if (user?.id) {
      loadFavourites();
    }
  }, [user?.id, loadFavourites]);

  const handleRemoveFavourite = async (propertyId: string) => {
    await toggleFavourite(propertyId);
    await loadFavourites();
  };

  if (isLoading && !hasLoadedOnce) {
    return (
      <PageLayout>
        <div className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-32" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} />)}
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <TenantRoute>
      <PageLayout>
        <div className="container mx-auto px-4 py-8">
          <div ref={resultsTopRef} className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-1">Saved Properties</h1>
              <p className="text-muted-foreground text-sm">
                {pagination.total} bookmark{pagination.total === 1 ? '' : 's'} saved to your account
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={loadFavourites} disabled={isLoading} className="hidden sm:flex">
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

        {fetchError ? (
          <Card className="border-destructive/30">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-10 w-10 text-destructive mx-auto mb-3" />
              <p className="font-medium text-foreground mb-3">{fetchError}</p>
              <Button variant="outline" size="sm" onClick={loadFavourites}>
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : properties.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Heart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">No saved properties yet</h2>
              <p className="text-muted-foreground mb-6">
                Start browsing and bookmark properties you&apos;re interested in inspecting
              </p>
              <Button asChild>
                <Link href="/properties">
                  Browse Properties
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {properties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  onToggleFavourite={() => handleRemoveFavourite(property.id)}
                  isFavourited={true}
                />
              ))}
            </div>
            <Pagination
              page={pagination.page || page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={limit}
              onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
              onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
              pageSizeOptions={[...FAVOURITE_PAGE_SIZES]}
              itemLabel="saved properties"
              isLoading={isLoading}
              scrollTargetRef={resultsTopRef}
              ariaLabel="Saved properties pagination"
            />
          </>
        )}
      </div>
    </PageLayout>
    </TenantRoute>
  );
}

export default function TenantFavouritesPage() {
  return (
    <Suspense fallback={
      <TenantRoute>
        <PageLayout>
          <div className="container mx-auto px-4 py-8">
            <Skeleton variant="text" className="h-9 w-48 mb-6" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} />)}
            </div>
          </div>
        </PageLayout>
      </TenantRoute>
    }>
      <TenantFavouritesContent />
    </Suspense>
  );
}
