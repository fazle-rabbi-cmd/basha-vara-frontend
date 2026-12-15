'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  Building2,
  Search,
  Filter,
  CheckCircle2,
  Ban,
  Eye,
  Home,
  RefreshCw,
  AlertCircle,
  Check,
} from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Property, ListingStatus } from '@/types';
import { Pagination } from '@/components/ui/pagination';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useSearchParams } from 'next/navigation';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { BulkModerationActions } from '@/components/features/moderator/bulk-moderation-actions';

const ADMIN_PROPERTY_PAGE_SIZES = [10, 20, 50] as const;

function AdminPropertiesModerationContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 20,
    allowedLimits: ADMIN_PROPERTY_PAGE_SIZES,
  });

  const searchQuery = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || 'all';
  const selectedType = searchParams.get('type') || 'all';

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<Set<string>>(new Set());
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [propertyToSuspend, setPropertyToSuspend] = useState<{ id: string; title: string } | null>(null);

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
          search: searchQuery || undefined,
          status: statusFilter === 'all' ? undefined : statusFilter,
          propertyType: selectedType === 'all' ? undefined : selectedType,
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
  }, [beginRequest, page, limit, searchQuery, statusFilter, selectedType, showToast]);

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

  const filteredProperties = properties;

  const handleApprove = async (id: string, title: string) => {
    try {
      await apiClient.admin.updatePropertyStatus(id, 'available');
      setProperties((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: 'available' as ListingStatus } : p)),
      );
      showToast('success', `Listing "${title}" approved & published to live catalog.`);
    } catch {
      showToast('error', 'Failed to approve listing.');
    }
  };

  const handleSuspendClick = (id: string, title: string) => {
    setPropertyToSuspend({ id, title });
    setSuspendDialogOpen(true);
  };

  const handleConfirmSuspend = async () => {
    if (!propertyToSuspend) return;
    try {
      await apiClient.admin.updatePropertyStatus(propertyToSuspend.id, 'paused');
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyToSuspend.id ? { ...p, status: 'paused' as ListingStatus } : p)),
      );
      showToast('error', `Listing "${propertyToSuspend.title}" has been suspended/paused.`);
    } catch {
      showToast('error', 'Failed to suspend listing.');
    } finally {
      setSuspendDialogOpen(false);
      setPropertyToSuspend(null);
    }
  };

  const togglePropertySelection = (propertyId: string) => {
    setSelectedPropertyIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(propertyId)) {
        newSet.delete(propertyId);
      } else {
        newSet.add(propertyId);
      }
      return newSet;
    });
  };

  const clearSelection = () => {
    setSelectedPropertyIds(new Set());
  };

  const handleBulkPublish = async () => {
    setIsBulkProcessing(true);
    try {
      await Promise.all(
        Array.from(selectedPropertyIds).map((id) =>
          apiClient.admin.updatePropertyStatus(id, 'available')
        )
      );
      showToast('success', `Published ${selectedPropertyIds.size} properties`);
      setSelectedPropertyIds(new Set());
      await fetchProperties();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to publish properties');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkPause = async () => {
    setIsBulkProcessing(true);
    try {
      await Promise.all(
        Array.from(selectedPropertyIds).map((id) =>
          apiClient.admin.updatePropertyStatus(id, 'paused')
        )
      );
      showToast('success', `Paused ${selectedPropertyIds.size} properties`);
      setSelectedPropertyIds(new Set());
      await fetchProperties();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to pause properties');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkArchive = async () => {
    setIsBulkProcessing(true);
    try {
      await Promise.all(
        Array.from(selectedPropertyIds).map((id) =>
          apiClient.admin.updatePropertyStatus(id, 'archived')
        )
      );
      showToast('success', `Archived ${selectedPropertyIds.size} properties`);
      setSelectedPropertyIds(new Set());
      await fetchProperties();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to archive properties');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  return (
    <>
    <div>
        <DashboardPageHeader
          title="Property Moderation & Catalog"
          description="Audit listings, verify safety and amenity representations, and govern live listings."
          eyebrow="Admin workspace"
          actions={(
            <>
              <Badge variant="outline" className="px-3 py-1 text-sm">
                Total Catalog: {pagination.total}
              </Badge>
              <Button variant="outline" size="sm" onClick={fetchProperties} disabled={isLoading}>
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </>
          )}
        />

        {/* Filters and Search */}
        <Card ref={resultsTopRef} className="mb-8 border-border/70 shadow-sm">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by title, neighborhood (e.g. Dhanmondi, Gulshan)..."
                  className="pl-9"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                <select
                  value={statusFilter}
                  onChange={(e) => updateQueryParams({ status: e.target.value === 'all' ? undefined : e.target.value, page: 1 })}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Moderation Statuses</option>
                  <option value="available">Available (Live)</option>
                  <option value="paused">Paused / Pending</option>
                  <option value="rented">Marked as Rented</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <select
                  value={selectedType}
                  onChange={(e) => updateQueryParams({ type: e.target.value === 'all' ? undefined : e.target.value, page: 1 })}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Property Types</option>
                  <option value="apartment">Apartment</option>
                  <option value="flat">Flat</option>
                  <option value="house">House</option>
                  <option value="room">Room</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions Bar */}
        <BulkModerationActions
          selectedCount={selectedPropertyIds.size}
          onPublish={handleBulkPublish}
          onPause={handleBulkPause}
          onArchive={handleBulkArchive}
          onClear={clearSelection}
          isProcessing={isBulkProcessing}
        />

        {/* Listings List */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="p-6">
                  <div className="flex gap-4">
                    <Skeleton className="h-20 w-24 rounded-lg shrink-0" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-5 w-1/3" />
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-4 w-1/4" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : fetchError ? (
            <DashboardFetchError
              message={fetchError}
              onRetry={fetchProperties}
              isRetrying={isLoading}
            />
          ) : filteredProperties.length === 0 ? (
            <Card className="p-12 text-center border-dashed">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-60" />
              <h3 className="text-lg font-semibold text-foreground">No listings match criteria</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Try adjusting your search terms or filter selections.
              </p>
            </Card>
          ) : (
            filteredProperties.map((prop) => (
              <Card
                key={prop.id}
                className={cn('overflow-hidden hover:border-primary/40 transition-all shadow-sm relative', selectedPropertyIds.has(prop.id) && 'ring-2 ring-primary')}
              >
                <button
                  type="button"
                  onClick={() => togglePropertySelection(prop.id)}
                  className="absolute top-4 left-4 z-10 h-6 w-6 rounded-md border-2 bg-background/90 backdrop-blur-sm transition-colors flex items-center justify-center hover:bg-background"
                >
                  {selectedPropertyIds.has(prop.id) && <Check className="h-4 w-4 text-primary" />}
                </button>
                <div className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  {/* Property Info */}
                  <div className="flex items-start gap-4 flex-1">
                    <div className="h-20 w-24 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden relative border border-border">
                      {prop.photos && prop.photos.length > 0 ? (
                        <img
                          src={prop.photos[0].url}
                          alt={prop.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Home className="h-8 w-8 text-muted-foreground" />
                      )}
                    </div>
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground text-base sm:text-lg">
                          {prop.title}
                        </h3>
                        <Badge
                          variant={
                            prop.status === 'available'
                              ? 'success'
                              : prop.status === 'paused'
                              ? 'warning'
                              : 'secondary'
                          }
                        >
                          {prop.status}
                        </Badge>
                        <span className="text-xs uppercase font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground">
                          {prop.propertyType}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {prop.address}, {prop.area} • Floor {prop.floor || 'N/A'} of {prop.totalFloors || 'N/A'}
                      </p>
                      <div className="flex items-center gap-4 text-xs font-medium text-foreground pt-1">
                        <span>Rent: {formatCurrency(prop.rent || 0)}/mo</span>
                        <span>Deposit: {formatCurrency(prop.deposit || 0)}</span>
                        <span>{prop.bedrooms} Bed</span>
                        <span>{prop.bathrooms} Bath</span>
                        <span>{prop.size || 'N/A'} sqft</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/property-detail?id=${prop.id}`}>
                        <Eye className="h-4 w-4 mr-1.5" />
                        Preview
                      </Link>
                    </Button>

                    {prop.status === 'available' ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleSuspendClick(prop.id, prop.title)}
                      >
                        <Ban className="h-4 w-4 mr-1.5" />
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => handleApprove(prop.id, prop.title)}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        Approve
                      </Button>
                    )}
                  </div>
                </div>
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
          pageSizeOptions={[...ADMIN_PROPERTY_PAGE_SIZES]}
          itemLabel="properties"
          isLoading={isLoading}
          scrollTargetRef={resultsTopRef}
          ariaLabel="Admin properties pagination"
        />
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

export default function AdminPropertiesModerationPage() {
  return (
    <Suspense fallback={
      <div>
        <Skeleton className="h-10 w-64 mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-6"><Skeleton className="h-20 w-full" /></Card>
          ))}
        </div>
      </div>
    }>
      <AdminPropertiesModerationContent />
    </Suspense>
  );
}
