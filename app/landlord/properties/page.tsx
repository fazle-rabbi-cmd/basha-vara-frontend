'use client';

export const dynamic = 'force-dynamic';

import dynamicImport from 'next/dynamic';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '@/components/ui/pagination';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Building2 } from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PropertyCard } from '@/components/shared/property-card';
import { PropertyCardSkeleton } from '@/components/shared/property-card-skeleton';
import { PhotoUpload } from '@/components/shared/photo-upload';
import { AmenitySelector } from '@/components/shared/amenity-selector';
import { ListingStatus, Property } from '@/types';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { PullToRefreshIndicator } from '@/components/shared/pull-to-refresh-indicator';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useTranslations } from '@/i18n';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';

const LocationPicker = dynamicImport(() => import('@/components/shared/location-picker').then(mod => ({ default: mod.LocationPicker })), {
  ssr: false,
  loading: () => <div className="h-[250px] bg-muted animate-pulse rounded-lg" />,
});

// Mobile e 16px font (iOS auto-zoom bondho), desktop e 14px
const inputMobileClass = 'text-base sm:text-sm';

const initialFormData = {
  title: '',
  description: '',
  propertyType: 'apartment',
  rent: '',
  deposit: '',
  bedrooms: '3',
  bathrooms: '2',
  size: '1400',
  floor: '',
  totalFloors: '',
  balconyCount: '',
  address: '',
  area: '',
  city: 'Dhaka',
  lat: null as number | null,
  lng: null as number | null,
  availableFrom: new Date().toISOString().split('T')[0],
  amenityIds: [] as string[],
  status: 'available' as string,
  // Landlord Preferences
  allowedOccupation: 'ANY',
  allowedMaritalStatus: 'ANY',
  allowedFamilyType: 'ANY',
  maxOccupancy: '',
  minChildrenAge: '',
  maxChildrenAge: '',
  allowInfants: true,
  allowToddlers: true,
  allowSchoolAge: true,
  allowTeens: true,
  allowPets: false,
  allowSmoking: false,
  strictReturnTime: false,
  minReturnTime: '',
  quietHoursStart: '',
  quietHoursEnd: '',
  preferredGender: 'ANY',
};

const LANDLORD_PROPERTY_PAGE_SIZES = [12, 24, 48] as const;

function LandlordPropertiesContent() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const t = useTranslations();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 12,
    allowedLimits: LANDLORD_PROPERTY_PAGE_SIZES,
  });

  const searchQuery = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || 'all';

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState(initialFormData);

  const [propertyPhotos, setPropertyPhotos] = useState<any[]>([]);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<Set<string>>(new Set());
  const [bulkActionDialogOpen, setBulkActionDialogOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<'available' | 'paused' | null>(null);

  const loadProperties = useCallback(async () => {
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      clearCache();
      const res = await apiClient.properties.getMyProperties(
        {
          page,
          limit,
          status: statusFilter === 'all' ? undefined : (statusFilter as ListingStatus),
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
      setHasLoadedOnce(true);
    } catch (error: any) {
      if (error?.name === 'AbortError' || !req.isCurrent()) return;
      setFetchError(error instanceof Error ? error.message : t.common.toasts.failedToLoad);
      showToast('error', t.common.toasts.failedToLoad);
      setHasLoadedOnce(true);
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [beginRequest, page, limit, statusFilter, searchQuery, showToast]);

  const { isPulling, pullDistance, isRefreshing } = usePullToRefresh({
    onRefresh: loadProperties,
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
    if (user?.id) {
      loadProperties();
    }
  }, [user?.id, loadProperties]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/properties')) void loadProperties();
  }), [loadProperties]);

  const handleEditProperty = async (propertyId: string) => {
    try {
      const property = await apiClient.properties.getById(propertyId);
      setFormData({
        title: property.title,
        description: property.description,
        propertyType: property.propertyType.toLowerCase(),
        rent: property.rent.toString(),
        deposit: property.deposit?.toString() || '',
        bedrooms: property.bedrooms.toString(),
        bathrooms: property.bathrooms.toString(),
        size: property.size?.toString() || '1400',
        floor: property.floor !== undefined && property.floor !== null ? property.floor.toString() : '',
        totalFloors: property.totalFloors !== undefined && property.totalFloors !== null ? property.totalFloors.toString() : '',
        balconyCount: property.balconyCount !== undefined && property.balconyCount !== null ? property.balconyCount.toString() : '',
        address: property.address,
        area: property.area,
        city: property.city || 'Dhaka',
        lat: property.lat || null,
        lng: property.lng || null,
        availableFrom: property.availableFrom ? new Date(property.availableFrom).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        amenityIds: property.amenities?.map((a: any) => a.id) || [],
        status: property.status,
        // Load preference fields
        allowedOccupation: property.allowedOccupation || 'ANY',
        allowedMaritalStatus: property.allowedMaritalStatus || 'ANY',
        allowedFamilyType: property.allowedFamilyType || 'ANY',
        maxOccupancy: property.maxOccupancy?.toString() || '',
        minChildrenAge: property.minChildrenAge?.toString() || '',
        maxChildrenAge: property.maxChildrenAge?.toString() || '',
        allowInfants: property.allowInfants ?? true,
        allowToddlers: property.allowToddlers ?? true,
        allowSchoolAge: property.allowSchoolAge ?? true,
        allowTeens: property.allowTeens ?? true,
        allowPets: property.allowPets || false,
        allowSmoking: property.allowSmoking || false,
        strictReturnTime: property.strictReturnTime || false,
        minReturnTime: property.minReturnTime || '',
        quietHoursStart: property.quietHoursStart || '',
        quietHoursEnd: property.quietHoursEnd || '',
        preferredGender: property.preferredGender || 'ANY',
      });
      setPropertyPhotos(property.photos || []);
      setEditingPropertyId(propertyId);
      setIsDialogOpen(true);
    } catch (error) {
      showToast('error', t.common.landlord.failedToLoadProperty);
    }
  };

  useEffect(() => {
    const editPropertyId = searchParams.get('edit');
    const dialogParam = searchParams.get('dialog');
    if (editPropertyId && !isLoading && !isDialogOpen) {
      handleEditProperty(editPropertyId);
    } else if (dialogParam === 'add' && !isLoading && !isDialogOpen) {
      setIsDialogOpen(true);
    }
  }, [searchParams, isLoading, isDialogOpen]);

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.rent || !formData.address || !formData.area) {
      showToast('error', t.common.landlord.fillRequiredFields);
      return;
    }
    if (formData.lat === null || formData.lng === null) {
      showToast('error', t.common.landlord.selectLocation);
      return;
    }

    setIsSubmitting(true);
    try {
      const newProp = await apiClient.properties.create({
        title: formData.title,
        description: formData.description || 'Spacious rental unit in prime residential neighborhood.',
        propertyType: formData.propertyType,
        rentAmount: Number(formData.rent),
        depositAmount: formData.deposit ? Number(formData.deposit) : null,
        bedrooms: Number(formData.bedrooms),
        bathrooms: Number(formData.bathrooms),
        areaSqft: Number(formData.size),
        floor: formData.floor ? Number(formData.floor) : null,
        totalFloors: formData.totalFloors ? Number(formData.totalFloors) : null,
        balconyCount: formData.balconyCount ? Number(formData.balconyCount) : null,
        addressLine: formData.address,
        area: formData.area,
        city: formData.city,
        lat: formData.lat,
        lng: formData.lng,
        status: 'draft',
        availableFrom: new Date(formData.availableFrom),
        amenityIds: formData.amenityIds,
        // Landlord Preferences
        allowedOccupation: formData.allowedOccupation !== 'ANY' ? formData.allowedOccupation : undefined,
        allowedMaritalStatus: formData.allowedMaritalStatus !== 'ANY' ? formData.allowedMaritalStatus : undefined,
        allowedFamilyType: formData.allowedFamilyType !== 'ANY' ? formData.allowedFamilyType : undefined,
        maxOccupancy: formData.maxOccupancy ? parseInt(formData.maxOccupancy) : undefined,
        minChildrenAge: formData.minChildrenAge ? parseInt(formData.minChildrenAge) : undefined,
        maxChildrenAge: formData.maxChildrenAge ? parseInt(formData.maxChildrenAge) : undefined,
        allowInfants: formData.allowInfants,
        allowToddlers: formData.allowToddlers,
        allowSchoolAge: formData.allowSchoolAge,
        allowTeens: formData.allowTeens,
        allowPets: formData.allowPets,
        allowSmoking: formData.allowSmoking,
        strictReturnTime: formData.strictReturnTime,
        minReturnTime: formData.minReturnTime || undefined,
        quietHoursStart: formData.quietHoursStart || undefined,
        quietHoursEnd: formData.quietHoursEnd || undefined,
        preferredGender: formData.preferredGender !== 'ANY' ? formData.preferredGender : undefined,
      });

      setCreatedPropertyId(newProp.id);
      setProperties((prev) => [newProp, ...prev]);
      showToast('success', t.common.landlord.propertyCreated);
    } catch (err: any) {
      showToast('error', err.message || t.common.landlord.failedToCreate);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteProperty = async () => {
    if (!createdPropertyId) return;

    setIsSubmitting(true);
    try {
      await apiClient.properties.update(createdPropertyId, { status: formData.status });
      setIsDialogOpen(false);
      setFormData({
        ...initialFormData,
        status: 'available',
      });
      setPropertyPhotos([]);
      setCreatedPropertyId(null);
      setEditingPropertyId(null);
      await loadProperties();
      showToast('success', formData.status === 'available' ? t.common.landlord.propertyPublished : t.common.landlord.propertySaved);
    } catch (err: any) {
      showToast('error', err.message || t.common.landlord.failedToComplete);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPropertyId || !formData.title || !formData.rent || !formData.address || !formData.area) {
      showToast('error', t.common.landlord.fillRequiredFields);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.properties.update(editingPropertyId, {
        title: formData.title,
        description: formData.description || 'Spacious rental unit in prime residential neighborhood.',
        propertyType: formData.propertyType,
        rentAmount: Number(formData.rent),
        depositAmount: formData.deposit ? Number(formData.deposit) : null,
        bedrooms: Number(formData.bedrooms),
        bathrooms: Number(formData.bathrooms),
        areaSqft: Number(formData.size),
        floor: formData.floor ? Number(formData.floor) : null,
        totalFloors: formData.totalFloors ? Number(formData.totalFloors) : null,
        balconyCount: formData.balconyCount ? Number(formData.balconyCount) : null,
        addressLine: formData.address,
        area: formData.area,
        city: formData.city,
        lat: formData.lat,
        lng: formData.lng,
        availableFrom: new Date(formData.availableFrom),
        amenityIds: formData.amenityIds,
        photos: propertyPhotos,
        status: formData.status,
        // Landlord Preferences
        allowedOccupation: formData.allowedOccupation !== 'ANY' ? formData.allowedOccupation : undefined,
        allowedMaritalStatus: formData.allowedMaritalStatus !== 'ANY' ? formData.allowedMaritalStatus : undefined,
        allowedFamilyType: formData.allowedFamilyType !== 'ANY' ? formData.allowedFamilyType : undefined,
        maxOccupancy: formData.maxOccupancy ? parseInt(formData.maxOccupancy) : undefined,
        minChildrenAge: formData.minChildrenAge ? parseInt(formData.minChildrenAge) : undefined,
        maxChildrenAge: formData.maxChildrenAge ? parseInt(formData.maxChildrenAge) : undefined,
        allowInfants: formData.allowInfants,
        allowToddlers: formData.allowToddlers,
        allowSchoolAge: formData.allowSchoolAge,
        allowTeens: formData.allowTeens,
        allowPets: formData.allowPets,
        allowSmoking: formData.allowSmoking,
        strictReturnTime: formData.strictReturnTime,
        minReturnTime: formData.minReturnTime || undefined,
        quietHoursStart: formData.quietHoursStart || undefined,
        quietHoursEnd: formData.quietHoursEnd || undefined,
        preferredGender: formData.preferredGender !== 'ANY' ? formData.preferredGender : undefined,
      });
      await loadProperties();
      setIsDialogOpen(false);
      setFormData({
        ...initialFormData,
        status: 'available',
      });
      setPropertyPhotos([]);
      setEditingPropertyId(null);
      showToast('success', t.common.landlord.propertyUpdated);
    } catch (err: any) {
      showToast('error', err.message || t.common.landlord.failedToUpdate);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkAction = async () => {
    if (!bulkAction || selectedPropertyIds.size === 0) return;

    setIsSubmitting(true);
    try {
      await Promise.all(
        Array.from(selectedPropertyIds).map((id) =>
          apiClient.properties.update(id, { status: bulkAction })
        )
      );
      showToast('success', `Updated ${selectedPropertyIds.size} properties`);
      setSelectedPropertyIds(new Set());
      setBulkActionDialogOpen(false);
      setBulkAction(null);
      await loadProperties();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update properties');
    } finally {
      setIsSubmitting(false);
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

  // Get the statuses of selected properties for dynamic bulk actions
  const getSelectedPropertiesStatuses = () => {
    const selectedProperties = properties.filter(p => selectedPropertyIds.has(p.id));
    const statuses = new Set(selectedProperties.map(p => p.status));
    return {
      allAvailable: statuses.size === 1 && statuses.has('available'),
      allPaused: statuses.size === 1 && statuses.has('paused'),
      allRented: statuses.size === 1 && statuses.has('rented'),
      allDraft: statuses.size === 1 && statuses.has('draft'),
      allArchived: statuses.size === 1 && statuses.has('archived'),
      hasMixedStatuses: statuses.size > 1,
    };
  };

  if (isLoading && !hasLoadedOnce) {
    return (
      <div>
        <div className="mb-6 sm:mb-8">
          <Skeleton variant="text" className="h-8 sm:h-9 w-48 mb-2" />
          <Skeleton variant="text" className="h-5 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 [&>*]:min-w-0">
          {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} variant="landlord" />)}
        </div>
      </div>
    );
  }

  return (
    <>
      <PullToRefreshIndicator
        pullDistance={pullDistance}
        isPulling={isPulling}
        isRefreshing={isRefreshing}
        threshold={80}
      />
        <div>
            <DashboardPageHeader
              title={t.common.landlord.myPropertyPortfolio}
              description={t.common.landlord.myPropertyPortfolioDesc}
              eyebrow="Landlord workspace"
              actions={(
                <Button onClick={() => setIsDialogOpen(true)}>
                  <Plus className="mr-2 h-5 w-5" />
                  {t.common.landlord.addProperty}
                </Button>
              )}
            />

            <DashboardListToolbar
              searchValue={searchInput}
              onSearchChange={setSearchInput}
              searchPlaceholder={t.common.landlord.searchListings}
              onRefresh={loadProperties}
              isRefreshing={isLoading}
              actions={
                selectedPropertyIds.size > 0 && (() => {
                  const statusAnalysis = getSelectedPropertiesStatuses();
                  return (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm text-muted-foreground whitespace-nowrap">
                        {selectedPropertyIds.size} selected
                      </span>
                      <Button variant="outline" size="sm" onClick={clearSelection}>
                        Clear
                      </Button>
                      {/* Show "Set Available" only if not all are already available */}
                      {!statusAnalysis.allAvailable && (
                        <Button variant="default" size="sm" onClick={() => { setBulkAction('available'); setBulkActionDialogOpen(true); }}>
                          Set Available
                        </Button>
                      )}
                      {/* Show "Pause" only if not all are already paused */}
                      {!statusAnalysis.allPaused && (
                        <Button variant="outline" size="sm" onClick={() => { setBulkAction('paused'); setBulkActionDialogOpen(true); }}>
                          Pause
                        </Button>
                      )}
                    </div>
                  );
                })()
              }
              filters={(
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'available', 'paused', 'rented', 'draft', 'archived'] as const).map((status) => (
                  <Button
                    key={status}
                    type="button"
                    size="sm"
                    variant={statusFilter === status ? 'default' : 'outline'}
                    onClick={() => updateQueryParams({ status: status === 'all' ? undefined : status, page: 1 })}
                  >
                    {status === 'all' ? t.common.landlord.statusAll : status === 'available' ? 'Available' : status === 'paused' ? t.common.landlord.statusPaused : status === 'rented' ? t.common.landlord.statusRented : status === 'draft' ? t.common.landlord.statusDraft : status === 'archived' ? t.common.landlord.statusArchived : ''}
                  </Button>
                ))}
              </div>
              )}
            />
            <div ref={resultsTopRef} />

            {fetchError ? (
              <DashboardFetchError
                message={fetchError}
                onRetry={loadProperties}
                isRetrying={isLoading}
              />
            ) : properties.length === 0 ? (
              <Card className="rounded-xl border-border/70 shadow-sm">
                <CardContent className="p-6 sm:p-12 text-center">
                  <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h2 className="text-lg sm:text-xl font-semibold text-foreground mb-2 leading-tight">
                    {searchQuery || statusFilter !== 'all' ? t.common.landlord.noMatchingProperties : t.common.landlord.noPropertiesListed}
                  </h2>
                  <p className="text-muted-foreground mb-6 leading-relaxed">
                    {searchQuery || statusFilter !== 'all'
                      ? t.common.landlord.tryAdjustingSearch
                      : t.common.landlord.startByAddingProperty}
                  </p>
                  {(searchQuery || statusFilter !== 'all') && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearchInput('');
                        updateQueryParams({ search: undefined, status: undefined, page: 1 });
                      }}
                    >
                      {t.common.landlord.clearFilters}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 [&>*]:min-w-0">
                  {properties.map((property) => (
                    <div key={property.id} className="relative">
                      <input
                        type="checkbox"
                        checked={selectedPropertyIds.has(property.id)}
                        onChange={() => togglePropertySelection(property.id)}
                        className="absolute top-3 left-3 z-10 h-5 w-5 rounded border-2 border-border bg-background checked:bg-primary checked:border-primary cursor-pointer"
                      />
                      <PropertyCard property={property} onEdit={handleEditProperty} />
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
                  pageSizeOptions={[...LANDLORD_PROPERTY_PAGE_SIZES]}
                  itemLabel="properties"
                  isLoading={isLoading}
                  scrollTargetRef={resultsTopRef}
                  ariaLabel="Landlord properties pagination"
                />
              </>
            )}
        </div>

        {/* Add/Edit Property Modal */}

        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setFormData({
              ...initialFormData,
              status: 'available',
            });
            setPropertyPhotos([]);
            setCreatedPropertyId(null);
            setEditingPropertyId(null);
            if (searchParams.get('dialog') || searchParams.get('edit')) {
              updateQueryParams({ dialog: undefined, edit: undefined }, 'replace');
            }
          }
          setIsDialogOpen(open);
        }}>
          <DialogContent className="w-[calc(100vw-1.5rem)] max-w-xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
            {editingPropertyId ? (
              <>
                <DialogHeader className="text-left">
                  <DialogTitle>{t.common.landlord.editProperty}</DialogTitle>
                  <DialogDescription>
                    {t.common.landlord.updatePropertyDetails}
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleUpdateProperty} className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="title">{t.common.landlord.propertyTitle}</Label>
                    <Input
                      id="title"
                      className={inputMobileClass}
                      placeholder={t.common.landlord.propertyTitlePlaceholder}
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="rent">{t.common.landlord.monthlyRent}</Label>
                      <Input
                        id="rent"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        placeholder="35000"
                        value={formData.rent}
                        onChange={(e) => setFormData({ ...formData, rent: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="deposit">{t.common.landlord.securityDeposit}</Label>
                      <Input
                        id="deposit"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        placeholder="70000"
                        value={formData.deposit}
                        onChange={(e) => setFormData({ ...formData, deposit: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="availableFrom">{t.common.landlord.availableFrom}</Label>
                    <Input
                      id="availableFrom"
                      type="date"
                      className={inputMobileClass}
                      value={formData.availableFrom}
                      onChange={(e) => setFormData({ ...formData, availableFrom: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      {t.common.landlord.availableFromHint}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="bedrooms">{t.common.landlord.bedrooms}</Label>
                      <Input
                        id="bedrooms"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.bedrooms}
                        onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="bathrooms">{t.common.landlord.bathrooms}</Label>
                      <Input
                        id="bathrooms"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.bathrooms}
                        onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0 col-span-2 sm:col-span-1">
                      <Label htmlFor="size">{t.common.landlord.size}</Label>
                      <Input
                        id="size"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.size}
                        onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="floor">{t.common.landlord.floorLevel}</Label>
                      <Input
                        id="floor"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder={t.common.landlord.floorLevelPlaceholder}
                        className={inputMobileClass}
                        value={formData.floor}
                        onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="totalFloors">{t.common.landlord.totalFloors}</Label>
                      <Input
                        id="totalFloors"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        placeholder={t.common.landlord.totalFloorsPlaceholder}
                        className={inputMobileClass}
                        value={formData.totalFloors}
                        onChange={(e) => setFormData({ ...formData, totalFloors: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="balconyCount">Number of Balconies</Label>
                      <Input
                        id="balconyCount"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="e.g. 2"
                        className={inputMobileClass}
                        value={formData.balconyCount}
                        onChange={(e) => setFormData({ ...formData, balconyCount: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="area">Area / Thana *</Label>
                      <Input
                        id="area"
                        className={inputMobileClass}
                        placeholder="e.g. Dhanmondi, Gulshan, Mirpur"
                        value={formData.area}
                        onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="propertyType">Property Type</Label>
                      <select
                        id="propertyType"
                        value={formData.propertyType}
                        onChange={(e) => setFormData({ ...formData, propertyType: e.target.value })}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="apartment">Apartment</option>
                        <option value="flat">Flat</option>
                        <option value="house">House</option>
                        <option value="studio">Studio</option>
                        <option value="room">Room</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="address">Address Line *</Label>
                    <Input
                      id="address"
                      className={inputMobileClass}
                      placeholder="e.g. House 42, Road 8A, Dhanmondi"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Exact Location</Label>
                    <LocationPicker
                      onLocationSelect={(lat, lng, details) => {
                        setFormData((current) => ({
                          ...current,
                          lat,
                          lng,
                          ...(details?.area && !current.area ? { area: details.area } : {}),
                          ...(details?.address && !current.address ? { address: details.address } : {}),
                          ...(details?.city && !current.city ? { city: details.city } : {}),
                        }));
                      }}
                      initialLocation={formData.lat && formData.lng ? { lat: formData.lat, lng: formData.lng } : undefined}
                      height="250px"
                      address={[formData.address, formData.area, formData.city || 'Dhaka', 'Bangladesh'].filter(Boolean).join(', ')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="description">Property Description</Label>
                    <Textarea
                      id="description"
                      rows={3}
                      className={inputMobileClass}
                      placeholder="Describe ventilation, daylight, balcony views, generator, lift..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>

                  <AmenitySelector
                    selectedIds={formData.amenityIds}
                    onChange={(ids) => setFormData({ ...formData, amenityIds: ids })}
                    disabled={isSubmitting}
                  />

                  {/* Tenant Preferences */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="font-semibold text-lg">Tenant Preferences</h3>
                    <p className="text-sm text-muted-foreground">
                      Set preferences for tenants (optional - leave as "Any" for no restrictions)
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="allowedOccupation">Allowed Occupation</Label>
                        <Select
                          id="allowedOccupation"
                          value={formData.allowedOccupation}
                          onChange={(e) => setFormData({ ...formData, allowedOccupation: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="STUDENT">Student only</option>
                          <option value="WORKING">Working professional only</option>
                          <option value="BOTH">Student or Working</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="allowedMaritalStatus">Allowed Marital Status</Label>
                        <Select
                          id="allowedMaritalStatus"
                          value={formData.allowedMaritalStatus}
                          onChange={(e) => setFormData({ ...formData, allowedMaritalStatus: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="SINGLE">Single only</option>
                          <option value="MARRIED">Married only</option>
                          <option value="DIVORCED">Divorced only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="allowedFamilyType">Family Type</Label>
                        <Select
                          id="allowedFamilyType"
                          value={formData.allowedFamilyType}
                          onChange={(e) => setFormData({ ...formData, allowedFamilyType: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="FAMILY">Family only</option>
                          <option value="BACHELOR">Bachelor only</option>
                          <option value="SUBLET">Sublet only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="maxOccupancy">Max Occupancy</Label>
                        <Input
                          id="maxOccupancy"
                          type="number"
                          min="1"
                          placeholder="Total people allowed (e.g., 5)"
                          value={formData.maxOccupancy}
                          onChange={(e) => setFormData({ ...formData, maxOccupancy: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">Including children</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="preferredGender">Preferred Gender</Label>
                        <Select
                          id="preferredGender"
                          value={formData.preferredGender}
                          onChange={(e) => setFormData({ ...formData, preferredGender: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="MALE">Male only</option>
                          <option value="FEMALE">Female only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="minReturnTime">Min Return Time</Label>
                        <Input
                          id="minReturnTime"
                          type="time"
                          value={formData.minReturnTime}
                          onChange={(e) => {
                            setFormData({ ...formData, minReturnTime: e.target.value });
                            if (!formData.strictReturnTime) {
                              setFormData({ ...formData, strictReturnTime: true, minReturnTime: e.target.value });
                            }
                          }}
                          className={!formData.strictReturnTime ? 'opacity-50' : ''}
                        />
                        <p className="text-xs text-muted-foreground">
                          Tenant must return by this time
                        </p>
                      </div>
                    </div>

                    {/* Children Age Preferences */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Children Age Restrictions</h4>
                      <p className="text-xs text-muted-foreground">
                        Set age restrictions for children (optional - leave empty for no restrictions)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="minChildrenAge">Min Child Age</Label>
                          <Input
                            id="minChildrenAge"
                            type="number"
                            min="0"
                            placeholder="e.g., 2"
                            value={formData.minChildrenAge}
                            onChange={(e) => setFormData({ ...formData, minChildrenAge: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="maxChildrenAge">Max Child Age</Label>
                          <Input
                            id="maxChildrenAge"
                            type="number"
                            min="0"
                            placeholder="e.g., 17"
                            value={formData.maxChildrenAge}
                            onChange={(e) => setFormData({ ...formData, maxChildrenAge: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowInfants"
                            checked={formData.allowInfants}
                            onChange={(e) => setFormData({ ...formData, allowInfants: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowInfants" className="text-sm">Infants (0-2)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowToddlers"
                            checked={formData.allowToddlers}
                            onChange={(e) => setFormData({ ...formData, allowToddlers: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowToddlers" className="text-sm">Toddlers (2-5)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowSchoolAge"
                            checked={formData.allowSchoolAge}
                            onChange={(e) => setFormData({ ...formData, allowSchoolAge: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowSchoolAge" className="text-sm">School Age (6-12)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowTeens"
                            checked={formData.allowTeens}
                            onChange={(e) => setFormData({ ...formData, allowTeens: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowTeens" className="text-sm">Teens (13-17)</Label>
                        </div>
                      </div>
                    </div>

                    {/* Quiet Hours */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Quiet Hours</h4>
                      <p className="text-xs text-muted-foreground">
                        Set quiet hours when noise should be minimized (optional)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="quietHoursStart">Quiet Hours Start</Label>
                          <Input
                            id="quietHoursStart"
                            type="time"
                            value={formData.quietHoursStart}
                            onChange={(e) => setFormData({ ...formData, quietHoursStart: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="quietHoursEnd">Quiet Hours End</Label>
                          <Input
                            id="quietHoursEnd"
                            type="time"
                            value={formData.quietHoursEnd}
                            onChange={(e) => setFormData({ ...formData, quietHoursEnd: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="allowPets"
                          checked={formData.allowPets}
                          onChange={(e) => setFormData({ ...formData, allowPets: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="allowPets">Allow pets</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="allowSmoking"
                          checked={formData.allowSmoking}
                          onChange={(e) => setFormData({ ...formData, allowSmoking: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="allowSmoking">Allow smoking</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="strictReturnTime"
                          checked={formData.strictReturnTime}
                          onChange={(e) => setFormData({ ...formData, strictReturnTime: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="strictReturnTime">Enforce return time</Label>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="status">Property Status</Label>
                    <select
                      id="status"
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="available">Available</option>
                      <option value="paused">Paused</option>
                      <option value="rented">Rented</option>
                      <option value="archived">Archived</option>
                    </select>
                    <p className="text-xs text-muted-foreground">
                      {formData.status === 'available' && 'Property is visible to tenants and can receive applications'}
                      {formData.status === 'paused' && 'Property is hidden from tenants but remains in your portfolio'}
                      {formData.status === 'rented' && 'Property is marked as rented and hidden from search'}
                      {formData.status === 'archived' && 'Property is archived and will not be shown anywhere'}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Property Photos</Label>
                    <PhotoUpload
                      propertyId={editingPropertyId || ''}
                      existingPhotos={propertyPhotos}
                      onPhotosChange={setPropertyPhotos}
                      maxPhotos={20}
                    />
                  </div>

                  <DialogFooter className="pt-2 flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      variant="outline"
                      type="button"
                      className="w-full sm:w-auto"
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
                      {isSubmitting ? 'Updating...' : 'Update Property'}
                    </Button>
                  </DialogFooter>
                </form>
              </>
            ) : createdPropertyId ? (
              <>
                <DialogHeader className="text-left">
                  <DialogTitle>Upload Property Photos</DialogTitle>
                  <DialogDescription>
                    Add photos to make your listing more attractive. Upload at least one photo to publish.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 min-w-0">
                  <PhotoUpload
                    propertyId={createdPropertyId}
                    existingPhotos={propertyPhotos}
                    onPhotosChange={setPropertyPhotos}
                    maxPhotos={20}
                  />

                  <DialogFooter className="pt-2 flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      variant="outline"
                      type="button"
                      className="w-full sm:w-auto"
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCompleteProperty}
                      className="w-full sm:w-auto"
                      disabled={propertyPhotos.length === 0 || isSubmitting}
                    >
                      {isSubmitting
                        ? 'Saving...'
                        : `${formData.status === 'available' ? 'Complete & Publish' : 'Complete Listing'} (${propertyPhotos.length} photos)`}
                    </Button>
                  </DialogFooter>
                </div>
              </>
            ) : (
              <>
                <DialogHeader className="text-left">
                  <DialogTitle>List a New Rental Property</DialogTitle>
                  <DialogDescription>
                    Provide property details and rent terms to create a draft listing.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleCreateProperty} className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="title">Property Title *</Label>
                    <Input
                      id="title"
                      className={inputMobileClass}
                      placeholder="e.g. Modern 3-Bedroom Flat in Dhanmondi Road 8A"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="rent">Monthly Rent (৳) *</Label>
                      <Input
                        id="rent"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        placeholder="35000"
                        value={formData.rent}
                        onChange={(e) => setFormData({ ...formData, rent: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="deposit">Security Deposit (৳)</Label>
                      <Input
                        id="deposit"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        placeholder="70000"
                        value={formData.deposit}
                        onChange={(e) => setFormData({ ...formData, deposit: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="availableFrom">Available From *</Label>
                    <Input
                      id="availableFrom"
                      type="date"
                      className={inputMobileClass}
                      value={formData.availableFrom}
                      onChange={(e) => setFormData({ ...formData, availableFrom: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      When will this property be ready for tenants to move in?
                    </p>
                  </div>

                  {/* Mobile: bed + bath ek row, size niche full width. Desktop: 3 column */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="bedrooms">Bedrooms</Label>
                      <Input
                        id="bedrooms"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.bedrooms}
                        onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="bathrooms">Bathrooms</Label>
                      <Input
                        id="bathrooms"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.bathrooms}
                        onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0 col-span-2 sm:col-span-1">
                      <Label htmlFor="size">Size (sqft)</Label>
                      <Input
                        id="size"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        className={inputMobileClass}
                        value={formData.size}
                        onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="floor">Floor Level</Label>
                      <Input
                        id="floor"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="e.g. 4 (4th floor)"
                        className={inputMobileClass}
                        value={formData.floor}
                        onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="totalFloors">Total Floors in Building</Label>
                      <Input
                        id="totalFloors"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        placeholder="e.g. 7"
                        className={inputMobileClass}
                        value={formData.totalFloors}
                        onChange={(e) => setFormData({ ...formData, totalFloors: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="balconyCount">Number of Balconies</Label>
                      <Input
                        id="balconyCount"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="e.g. 2"
                        className={inputMobileClass}
                        value={formData.balconyCount}
                        onChange={(e) => setFormData({ ...formData, balconyCount: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="area">Area / Thana *</Label>
                      <Input
                        id="area"
                        className={inputMobileClass}
                        placeholder="e.g. Dhanmondi, Gulshan, Mirpur"
                        value={formData.area}
                        onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="propertyType">Property Type</Label>
                      <select
                        id="propertyType"
                        value={formData.propertyType}
                        onChange={(e) => setFormData({ ...formData, propertyType: e.target.value })}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="apartment">Apartment</option>
                        <option value="flat">Flat</option>
                        <option value="house">House</option>
                        <option value="studio">Studio</option>
                        <option value="room">Room</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="address">Address Line *</Label>
                    <Input
                      id="address"
                      className={inputMobileClass}
                      placeholder="e.g. House 42, Road 8A, Dhanmondi"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Property Location *</Label>
                    <LocationPicker
                      onLocationSelect={(lat, lng, details) => {
                        setFormData((current) => ({
                          ...current,
                          lat,
                          lng,
                          ...(details?.area && !current.area ? { area: details.area } : {}),
                          ...(details?.address && !current.address ? { address: details.address } : {}),
                          ...(details?.city && !current.city ? { city: details.city } : {}),
                        }));
                      }}
                      initialLocation={formData.lat && formData.lng ? { lat: formData.lat, lng: formData.lng } : undefined}
                      height="250px"
                      address={[formData.address, formData.area, formData.city || 'Dhaka', 'Bangladesh'].filter(Boolean).join(', ')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="description">Property Description</Label>
                    <Textarea
                      id="description"
                      rows={3}
                      className={inputMobileClass}
                      placeholder="Describe ventilation, daylight, balcony views, generator, lift..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>

                  <AmenitySelector
                    selectedIds={formData.amenityIds}
                    onChange={(ids) => setFormData({ ...formData, amenityIds: ids })}
                    disabled={isSubmitting}
                  />

                  {/* Tenant Preferences */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="font-semibold text-lg">Tenant Preferences</h3>
                    <p className="text-sm text-muted-foreground">
                      Set preferences for tenants (optional - leave as "Any" for no restrictions)
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="allowedOccupation">Allowed Occupation</Label>
                        <Select
                          id="allowedOccupation"
                          value={formData.allowedOccupation}
                          onChange={(e) => setFormData({ ...formData, allowedOccupation: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="STUDENT">Student only</option>
                          <option value="WORKING">Working professional only</option>
                          <option value="BOTH">Student or Working</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="allowedMaritalStatus">Allowed Marital Status</Label>
                        <Select
                          id="allowedMaritalStatus"
                          value={formData.allowedMaritalStatus}
                          onChange={(e) => setFormData({ ...formData, allowedMaritalStatus: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="SINGLE">Single only</option>
                          <option value="MARRIED">Married only</option>
                          <option value="DIVORCED">Divorced only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="allowedFamilyType">Family Type</Label>
                        <Select
                          id="allowedFamilyType"
                          value={formData.allowedFamilyType}
                          onChange={(e) => setFormData({ ...formData, allowedFamilyType: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="FAMILY">Family only</option>
                          <option value="BACHELOR">Bachelor only</option>
                          <option value="SUBLET">Sublet only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="maxOccupancy">Max Occupancy</Label>
                        <Input
                          id="maxOccupancy"
                          type="number"
                          min="1"
                          placeholder="Total people allowed (e.g., 5)"
                          value={formData.maxOccupancy}
                          onChange={(e) => setFormData({ ...formData, maxOccupancy: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">Including children</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="preferredGender">Preferred Gender</Label>
                        <Select
                          id="preferredGender"
                          value={formData.preferredGender}
                          onChange={(e) => setFormData({ ...formData, preferredGender: e.target.value })}
                        >
                          <option value="ANY">Any</option>
                          <option value="MALE">Male only</option>
                          <option value="FEMALE">Female only</option>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="minReturnTime">Min Return Time</Label>
                        <Input
                          id="minReturnTime"
                          type="time"
                          value={formData.minReturnTime}
                          onChange={(e) => {
                            setFormData({ ...formData, minReturnTime: e.target.value });
                            if (!formData.strictReturnTime) {
                              setFormData({ ...formData, strictReturnTime: true, minReturnTime: e.target.value });
                            }
                          }}
                          className={!formData.strictReturnTime ? 'opacity-50' : ''}
                        />
                        <p className="text-xs text-muted-foreground">
                          Tenant must return by this time
                        </p>
                      </div>
                    </div>

                    {/* Children Age Preferences */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Children Age Restrictions</h4>
                      <p className="text-xs text-muted-foreground">
                        Set age restrictions for children (optional - leave empty for no restrictions)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="minChildrenAge">Min Child Age</Label>
                          <Input
                            id="minChildrenAge"
                            type="number"
                            min="0"
                            placeholder="e.g., 2"
                            value={formData.minChildrenAge}
                            onChange={(e) => setFormData({ ...formData, minChildrenAge: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="maxChildrenAge">Max Child Age</Label>
                          <Input
                            id="maxChildrenAge"
                            type="number"
                            min="0"
                            placeholder="e.g., 17"
                            value={formData.maxChildrenAge}
                            onChange={(e) => setFormData({ ...formData, maxChildrenAge: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowInfants"
                            checked={formData.allowInfants}
                            onChange={(e) => setFormData({ ...formData, allowInfants: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowInfants" className="text-sm">Infants (0-2)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowToddlers"
                            checked={formData.allowToddlers}
                            onChange={(e) => setFormData({ ...formData, allowToddlers: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowToddlers" className="text-sm">Toddlers (2-5)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowSchoolAge"
                            checked={formData.allowSchoolAge}
                            onChange={(e) => setFormData({ ...formData, allowSchoolAge: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowSchoolAge" className="text-sm">School Age (6-12)</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="allowTeens"
                            checked={formData.allowTeens}
                            onChange={(e) => setFormData({ ...formData, allowTeens: e.target.checked })}
                            className="h-4 w-4 accent-primary border-2 border-input rounded"
                          />
                          <Label htmlFor="allowTeens" className="text-sm">Teens (13-17)</Label>
                        </div>
                      </div>
                    </div>

                    {/* Quiet Hours */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Quiet Hours</h4>
                      <p className="text-xs text-muted-foreground">
                        Set quiet hours when noise should be minimized (optional)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="quietHoursStart">Quiet Hours Start</Label>
                          <Input
                            id="quietHoursStart"
                            type="time"
                            value={formData.quietHoursStart}
                            onChange={(e) => setFormData({ ...formData, quietHoursStart: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="quietHoursEnd">Quiet Hours End</Label>
                          <Input
                            id="quietHoursEnd"
                            type="time"
                            value={formData.quietHoursEnd}
                            onChange={(e) => setFormData({ ...formData, quietHoursEnd: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="allowPets"
                          checked={formData.allowPets}
                          onChange={(e) => setFormData({ ...formData, allowPets: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="allowPets">Allow pets</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="allowSmoking"
                          checked={formData.allowSmoking}
                          onChange={(e) => setFormData({ ...formData, allowSmoking: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="allowSmoking">Allow smoking</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="strictReturnTime"
                          checked={formData.strictReturnTime}
                          onChange={(e) => setFormData({ ...formData, strictReturnTime: e.target.checked })}
                          className="h-4 w-4 accent-primary border-2 border-input rounded"
                        />
                        <Label htmlFor="strictReturnTime">Enforce return time</Label>
                      </div>
                    </div>
                  </div>

                  {/* Mobile e primary action upore, full width */}
                  <DialogFooter className="pt-2 flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      variant="outline"
                      type="button"
                      className="w-full sm:w-auto"
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
                      {isSubmitting ? (editingPropertyId ? 'Updating...' : 'Creating...') : (editingPropertyId ? 'Update Property' : 'Create Draft')}
                    </Button>
                  </DialogFooter>
                </form>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Bulk Action Confirmation Dialog */}
        <Dialog open={bulkActionDialogOpen} onOpenChange={setBulkActionDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Bulk Action</DialogTitle>
              <DialogDescription>
                {bulkAction === 'available' && 'Are you sure you want to set these properties as available? They will be visible to tenants.'}
                {bulkAction === 'paused' && 'Are you sure you want to pause these properties? They will be hidden from tenants but remain in your portfolio.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setBulkActionDialogOpen(false);
                  setBulkAction(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="default"
                onClick={handleBulkAction}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Updating...' : `Confirm (${selectedPropertyIds.size} properties)`}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </>
  );
}

export default function LandlordPropertiesPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]">Loading...</div>}>
      <LandlordPropertiesContent />
    </Suspense>
  );
}