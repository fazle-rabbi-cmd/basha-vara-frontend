'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '@/components/ui/pagination';
import { ArrowRight, Heart } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useFavourites } from '@/features/favourites/favourite-context';
import { apiClient, clearCache } from '@/lib/api-client';
import { Property } from '@/types';
import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { PropertyCard } from '@/components/shared/property-card';
import { PropertyCardSkeleton } from '@/components/shared/property-card-skeleton';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { PropertyComparison, CompareToggle } from '@/components/features/tenant/property-comparison';

const FAVOURITE_PAGE_SIZES = [12, 24, 48] as const;

function TenantFavouritesContent() {
  const { user } = useAuth();
  const { toggleFavourite } = useFavourites();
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
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);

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

  const handleToggleCompare = (propertyId: string) => {
    setCompareIds((prev) =>
      prev.includes(propertyId) ? prev.filter((id) => id !== propertyId) : [...prev, propertyId].slice(0, 3)
    );
  };

  if (isLoading && !hasLoadedOnce) {
    return (
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-32" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} />)}
          </div>
        </div>
    );
  }

  return (
    <div>
          <DashboardPageHeader
            title="Saved Properties"
            description={`${pagination.total} bookmark${pagination.total === 1 ? '' : 's'} saved to your account`}
            eyebrow="Tenant workspace"
            actions={
              compareIds.length > 0 && (
                <Button size="sm" onClick={() => setShowComparison(true)}>
                  Compare ({compareIds.length})
                </Button>
              )
            }
          />
          <div ref={resultsTopRef} />

        {fetchError ? (
          <DashboardFetchError
            message={fetchError}
            onRetry={loadFavourites}
            isRetrying={isLoading}
          />
        ) : properties.length === 0 ? (
          <Card className="rounded-xl border-border/70 shadow-sm">
            <CardContent className="p-12 text-center">
              <Heart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2 leading-tight">No saved properties yet</h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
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
                <div key={property.id} className="relative">
                  <CompareToggle
                    isSelected={compareIds.includes(property.id)}
                    onToggle={() => handleToggleCompare(property.id)}
                    count={compareIds.indexOf(property.id) + 1}
                  />
                  <PropertyCard
                    property={property}
                    onToggleFavourite={() => handleRemoveFavourite(property.id)}
                    isFavourited={true}
                  />
                </div>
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

        {showComparison && (
          <PropertyComparison
            properties={properties}
            onClose={() => {
              setShowComparison(false);
              setCompareIds([]);
            }}
          />
        )}
      </div>
  );
}

export default function TenantFavouritesPage() {
  return (
    <Suspense fallback={
      <div>
        <Skeleton variant="text" className="h-9 w-48 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} />)}
        </div>
      </div>
    }>
      <TenantFavouritesContent />
    </Suspense>
  );
}
