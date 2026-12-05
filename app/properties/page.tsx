'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { RangeSlider } from '@/components/shared/range-slider';
import { Search, SlidersHorizontal, X, FilterX, Map, List, MapPin, Building2, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useProperties } from '@/features/properties/property-service';
import { useFavourites } from '@/features/favourites/favourite-service';
import { useAuth } from '@/features/auth/auth-context';
import { useState, useEffect, Suspense, lazy } from 'react';
import { useSearchParams } from 'next/navigation';
import { Amenity, PropertySearchFilters, PropertySearchParams } from '@/types';
import { PropertyCardSkeleton } from '@/components/shared/property-card-skeleton';
import { apiClient } from '@/lib/api-client';
import { usePlatform } from '@/lib/platform/platform-context';
import { formatCurrency } from '@/lib/utils';
import { useTranslations } from '@/i18n';

const PropertyCard = lazy(() => import('@/components/shared/property-card').then(m => ({ default: m.PropertyCard })));
const PropertyMap = lazy(() => import('@/components/shared/property-map').then(m => ({ default: m.PropertyMap })));

const amenityCategories: Amenity['category'][] = ['essential', 'safety', 'utility', 'luxury'];

function PropertiesPageContent() {
  const { properties, isLoading, fetchProperties, pagination } = useProperties();
  const { user, isAuthenticated } = useAuth();
  const { toggleFavourite, isFavourited } = useFavourites(user?.id || '', user?.role || '');
  const { isMobile, triggerHaptic } = usePlatform();
  const t = useTranslations();
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [localSearchParams, setSearchParams] = useState<PropertySearchParams>(() => {
    const area = searchParams.get('area');
    const type = searchParams.get('type');
    const search = searchParams.get('search');
    return {
      page: 1,
      limit: 12,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: (area || type) ? {
        area: area || undefined,
        propertyType: (type as PropertySearchFilters['propertyType']) || undefined,
      } : undefined,
      searchQuery: search || undefined,
    };
  });
  const [draftFilters, setDraftFilters] = useState<PropertySearchFilters>(() => ({
    ...localSearchParams.filters,
    amenities: localSearchParams.filters?.amenities ?? [],
  }));
  const [savedLocationPreferences, setSavedLocationPreferences] = useState<{
    city: string;
    district: string;
    preferredAreas: string;
    locationEnabled: boolean;
  } | null>(null);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenitiesLoading, setAmenitiesLoading] = useState(true);
  const [quickFilterFacets, setQuickFilterFacets] = useState<{
    propertyTypes: Array<{ value: string; count: number }>;
    areas: Array<{ value: string; count: number }>;
  }>({ propertyTypes: [], areas: [] });
  const [quickFiltersLoading, setQuickFiltersLoading] = useState(true);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [rentRange, setRentRange] = useState({ min: 0, max: 500000 });

  useEffect(() => {
    let active = true;
    apiClient.properties.getAmenities()
      .then((items) => {
        if (active) setAmenities(items);
      })
      .finally(() => {
        if (active) setAmenitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiClient.properties.getQuickFilterFacets()
      .then((facets) => {
        if (active) setQuickFilterFacets(facets);
      })
      .catch(() => {
        if (active) setQuickFilterFacets({ propertyTypes: [], areas: [] });
      })
      .finally(() => {
        if (active) setQuickFiltersLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setSavedLocationPreferences(null);
      return;
    }

    let active = true;
    apiClient.users.getLocationPreference()
      .then((preferences) => {
        if (active) setSavedLocationPreferences(preferences);
      })
      .catch(() => {
        if (active) setSavedLocationPreferences(null);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.id]);

  // Debounce search input updates to query params
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchParams(prev => {
        const query = searchInput.trim() || undefined;
        if (prev.searchQuery === query) return prev;
        return {
          ...prev,
          page: 1,
          searchQuery: query,
        };
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchProperties(localSearchParams);
  }, [localSearchParams, fetchProperties]);

  // Calculate rent range from properties
  useEffect(() => {
    if (properties.length > 0) {
      const rents = properties.map(p => p.rent);
      const minRent = Math.min(...rents);
      const maxRent = Math.max(...rents);
      setRentRange({
        min: Math.floor(minRent / 1000) * 1000, // Round down to nearest 1000
        max: Math.ceil(maxRent / 1000) * 1000,   // Round up to nearest 1000
      });
    }
  }, [properties]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(prev => ({
      ...prev,
      page: 1,
      searchQuery: searchInput.trim() || undefined,
    }));
  };

  const handleFilterChange = <K extends keyof PropertySearchFilters>(
    key: K,
    value: PropertySearchFilters[K] | undefined,
  ) => {
    setDraftFilters((previous) => ({ ...previous, [key]: value }));
  };

  const handleAreaFilterChange = (value: string) => {
    const areas = [...new Set(value.split(',').map((area) => area.trim()).filter(Boolean))];
    setDraftFilters((previous) => ({
      ...previous,
      area: undefined,
      areas: areas.length ? areas : undefined,
    }));
  };

  const toggleQuickArea = (selectedArea: string) => {
    const currentAreas = localSearchParams.filters?.areas ??
      (localSearchParams.filters?.area ? [localSearchParams.filters.area] : []);
    const nextAreas = currentAreas.includes(selectedArea)
      ? currentAreas.filter((area) => area !== selectedArea)
      : [...currentAreas, selectedArea];
    const areaFilters = {
      area: undefined,
      areas: nextAreas.length ? nextAreas : undefined,
    };

    setDraftFilters((previous) => ({ ...previous, ...areaFilters }));
    setSearchParams((previous) => ({
      ...previous,
      page: 1,
      filters: { ...previous.filters, ...areaFilters },
    }));
  };

  const toggleQuickPropertyType = (selectedType: NonNullable<PropertySearchFilters['propertyType']>) => {
    const nextType = localSearchParams.filters?.propertyType === selectedType ? undefined : selectedType;
    setDraftFilters((previous) => ({ ...previous, propertyType: nextType }));
    setSearchParams((previous) => {
      const filters = { ...previous.filters, propertyType: nextType };
      return {
        ...previous,
        page: 1,
        filters: Object.values(filters).some((value) => value !== undefined && value !== '')
          ? filters
          : undefined,
      };
    });
  };

  const preferredAreas = savedLocationPreferences?.preferredAreas
    .split(',')
    .map((area) => area.trim())
    .filter(Boolean) ?? [];
  const hasSavedLocations = Boolean(
    savedLocationPreferences?.locationEnabled &&
    (savedLocationPreferences.district || savedLocationPreferences.city || preferredAreas.length),
  );

  const applySavedLocations = () => {
    if (!savedLocationPreferences || !hasSavedLocations) return;

    const locationFilters: Partial<PropertySearchFilters> = {
      district: savedLocationPreferences.district || undefined,
      city: savedLocationPreferences.city || undefined,
      area: undefined,
      areas: preferredAreas.length ? preferredAreas : undefined,
    };
    setDraftFilters((previous) => ({ ...previous, ...locationFilters }));
    setSearchParams((previous) => ({
      ...previous,
      page: 1,
      filters: { ...previous.filters, ...locationFilters },
    }));
  };

  const handleAmenityChange = (amenityId: string, checked: boolean) => {
    setDraftFilters((previous) => {
      const selected = new Set(previous.amenities ?? []);
      if (checked) selected.add(amenityId);
      else selected.delete(amenityId);
      return { ...previous, amenities: Array.from(selected) };
    });
  };

  const handleApplyFilters = () => {
    if (
      draftFilters.minRent !== undefined &&
      draftFilters.maxRent !== undefined &&
      draftFilters.minRent > draftFilters.maxRent
    ) {
      return;
    }

    const filters = Object.fromEntries(
      Object.entries(draftFilters).filter(([, value]) =>
        Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '',
      ),
    ) as PropertySearchFilters;

    setSearchParams((previous) => ({
      ...previous,
      page: 1,
      filters: Object.keys(filters).length ? filters : undefined,
    }));
  };

  const handleSortChange = (value: string) => {
    const [sortBy, sortOrder] = value.split('-');
    setSearchParams(prev => ({
      ...prev,
      page: 1,
      sortBy: sortBy as PropertySearchParams['sortBy'],
      sortOrder: sortOrder as 'asc' | 'desc'
    }));
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams({
      page: 1,
      limit: 12,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: undefined,
      searchQuery: undefined,
    });
    setDraftFilters({ amenities: [] });
  };

  const activeFilterCount = Object.values(localSearchParams.filters ?? {}).reduce(
    (count, value) => count + (Array.isArray(value) ? Number(value.length > 0) : Number(value !== undefined)),
    0,
  );
  const quickFilterChips = [
    {
      key: 'all',
      label: t.common.actions.all,
      count: undefined,
      active: activeFilterCount === 0,
      onClick: handleClearFilters,
    },
    ...quickFilterFacets.propertyTypes.map((facet) => {
      const value = facet.value as NonNullable<PropertySearchFilters['propertyType']>;
      return {
        key: `type-${value}`,
        label: t.common.properties.propertyTypes[value] || value,
        count: facet.count,
        active: localSearchParams.filters?.propertyType === value,
        onClick: () => toggleQuickPropertyType(value),
      };
    }),
    ...quickFilterFacets.areas.map((facet) => ({
      key: `area-${facet.value}`,
      label: facet.value,
      count: facet.count,
      active: localSearchParams.filters?.area === facet.value ||
        Boolean(localSearchParams.filters?.areas?.includes(facet.value)),
      onClick: () => toggleQuickArea(facet.value),
    })),
  ];
  const priceRangeInvalid = draftFilters.minRent !== undefined &&
    draftFilters.maxRent !== undefined &&
    draftFilters.minRent > draftFilters.maxRent;

  const minRentOutOfRange = draftFilters.minRent !== undefined &&
    (draftFilters.minRent < rentRange.min || draftFilters.minRent > rentRange.max);

  const maxRentOutOfRange = draftFilters.maxRent !== undefined &&
    (draftFilters.maxRent < rentRange.min || draftFilters.maxRent > rentRange.max);

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">Browse Properties</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Find your perfect rental home from our extensive listings
          </p>
        </div>

        {hasSavedLocations && (
          <div className="mb-5 flex flex-col gap-3 border-y border-border py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Saved locations: {[savedLocationPreferences?.district, savedLocationPreferences?.city, ...preferredAreas]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={applySavedLocations}>
              Use saved locations
            </Button>
          </div>
        )}

        {!isMobile ? (
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar Filters - Desktop */}
            {isFilterOpen && (
              <aside className="w-full lg:w-80 flex-shrink-0">
                <Card className="sticky top-4">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-lg font-semibold">{t.common.properties.filters}</h2>
                      {activeFilterCount > 0 && (
                        <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                          <FilterX className="h-4 w-4 mr-1" />
                          {t.common.properties.clear}
                        </Button>
                      )}
                    </div>

                    <div className="space-y-6">
                    {/* Area */}
                    <div className="space-y-2">
                      <label htmlFor="filter-area" className="text-sm font-medium">Areas</label>
                      <Input
                        id="filter-area"
                        placeholder="e.g. Dhanmondi, Gulshan"
                        value={draftFilters.areas?.join(', ') ?? draftFilters.area ?? ''}
                        onChange={(event) => handleAreaFilterChange(event.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="filter-district" className="text-sm font-medium">District</label>
                      <Input
                        id="filter-district"
                        placeholder="e.g. Dhaka"
                        value={draftFilters.district ?? ''}
                        onChange={(event) => handleFilterChange('district', event.target.value || undefined)}
                      />
                    </div>

                    {/* City */}
                    <div className="space-y-2">
                      <label htmlFor="filter-city" className="text-sm font-medium">{t.common.properties.city}</label>
                      <Input
                        id="filter-city"
                        placeholder="e.g. Dhaka"
                        value={draftFilters.city ?? ''}
                        onChange={(event) => handleFilterChange('city', event.target.value || undefined)}
                      />
                    </div>

                    {/* Property Type */}
                    <div className="space-y-2">
                      <label htmlFor="property-type" className="text-sm font-medium">{t.common.properties.propertyType}</label>
                      <Select
                        id="property-type"
                        value={draftFilters.propertyType ?? ''}
                        onChange={(event) => handleFilterChange('propertyType', (event.target.value || undefined) as PropertySearchFilters['propertyType'])}
                      >
                        <option value="">{t.common.properties.anyType}</option>
                        <option value="apartment">{t.common.properties.propertyTypes.apartment}</option>
                        <option value="flat">{t.common.properties.propertyTypes.flat}</option>
                        <option value="house">{t.common.properties.propertyTypes.house}</option>
                        <option value="studio">{t.common.properties.propertyTypes.studio}</option>
                        <option value="room">{t.common.properties.propertyTypes.room}</option>
                      </Select>
                    </div>

                    {/* Price Range */}
                    <div className="space-y-3">
                      <label className="text-sm font-medium">{t.common.properties.priceRange} (৳)</label>
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            min={rentRange.min}
                            max={rentRange.max}
                            step="1000"
                            placeholder={`Min (${formatCurrency(rentRange.min)})`}
                            value={draftFilters.minRent ?? ''}
                            onChange={(event) => handleFilterChange('minRent', event.target.value ? Number(event.target.value) : undefined)}
                            className={minRentOutOfRange ? 'border-destructive' : ''}
                          />
                          <Input
                            type="number"
                            min={rentRange.min}
                            max={rentRange.max}
                            step="1000"
                            placeholder={`Max (${formatCurrency(rentRange.max)})`}
                            value={draftFilters.maxRent ?? ''}
                            onChange={(event) => handleFilterChange('maxRent', event.target.value ? Number(event.target.value) : undefined)}
                            className={maxRentOutOfRange ? 'border-destructive' : ''}
                          />
                        </div>
                        {(minRentOutOfRange || maxRentOutOfRange) && (
                          <p className="text-xs text-destructive">
                            {t.common.properties.priceMustBeBetween} {formatCurrency(rentRange.min)} {t.common.properties.and} {formatCurrency(rentRange.max)}
                          </p>
                        )}
                        <RangeSlider
                          min={rentRange.min}
                          max={rentRange.max}
                          step={1000}
                          value={{
                            min: draftFilters.minRent ?? rentRange.min,
                            max: draftFilters.maxRent ?? rentRange.max,
                          }}
                          onChange={(range) => {
                            setDraftFilters(prev => ({
                              ...prev,
                              minRent: range.min === rentRange.min ? undefined : range.min,
                              maxRent: range.max === rentRange.max ? undefined : range.max,
                            }));
                          }}
                        />
                      </div>
                    </div>

                    {/* Bedrooms */}
                    <div className="space-y-2">
                      <label htmlFor="bedrooms" className="text-sm font-medium">{t.common.properties.bedrooms}</label>
                      <Select
                        id="bedrooms"
                        value={draftFilters.bedrooms?.toString() ?? ''}
                        onChange={(event) => handleFilterChange('bedrooms', event.target.value ? Number(event.target.value) : undefined)}
                      >
                        <option value="">{t.common.properties.any}</option>
                        {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}{count === 5 ? '+' : ''}</option>)}
                      </Select>
                    </div>

                    {/* Bathrooms */}
                    <div className="space-y-2">
                      <label htmlFor="bathrooms" className="text-sm font-medium">{t.common.properties.bathrooms}</label>
                      <Select
                        id="bathrooms"
                        value={draftFilters.bathrooms?.toString() ?? ''}
                        onChange={(event) => handleFilterChange('bathrooms', event.target.value ? Number(event.target.value) : undefined)}
                      >
                        <option value="">{t.common.properties.any}</option>
                        {[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count}{count === 4 ? '+' : ''}</option>)}
                      </Select>
                    </div>

                    {/* Available By */}
                    <div className="space-y-2">
                      <label htmlFor="availableBy" className="text-sm font-medium">Available By</label>
                      <Input
                        id="availableBy"
                        type="date"
                        value={draftFilters.availableBy ?? ''}
                        onChange={(event) => handleFilterChange('availableBy', event.target.value || undefined)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Show properties available on or before this date
                      </p>
                    </div>

                    {/* Amenities */}
                    <section className="space-y-3" aria-labelledby="amenity-filter-title">
                      <h2 id="amenity-filter-title" className="text-sm font-semibold">Amenities</h2>
                      {amenitiesLoading ? (
                        <p className="text-sm text-muted-foreground">Loading amenities...</p>
                      ) : amenities.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Amenities are unavailable right now.</p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {amenities.map((amenity) => (
                            <label key={amenity.id} className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={draftFilters.amenities?.includes(amenity.id) ?? false}
                                onChange={(event) => handleAmenityChange(amenity.id, event.target.checked)}
                                className="h-4 w-4 accent-primary"
                              />
                              <span>{amenity.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </section>

                    {priceRangeInvalid && (
                      <p className="text-sm text-destructive" role="alert">Minimum rent must not exceed maximum rent.</p>
                    )}

                    <Button onClick={handleApplyFilters} disabled={priceRangeInvalid} className="w-full">
                      {t.common.properties.applyFilters}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </aside>
            )}

            {/* Main Content - Desktop */}
            <div className="flex-1">
              {/* Search Bar */}
              <Card className="mb-6">
                <CardContent className="p-4">
                  <form onSubmit={handleSearch} className="flex gap-4">
                    <div className="flex-1">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                        <Input
                          placeholder="Search by location, property type..."
                          className="pl-10"
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                        />
                      </div>
                    </div>
                    <Button type="submit">Search</Button>
                    <Button
                      type="button"
                      variant={isFilterOpen ? "default" : "outline"}
                      onClick={() => setIsFilterOpen(!isFilterOpen)}
                    >
                      <SlidersHorizontal className="h-4 w-4 mr-2" />
                      Filters
                      {activeFilterCount > 0 && (
                        <span className="ml-2 bg-primary-foreground text-primary text-xs px-2 py-0.5 rounded-full">
                          {activeFilterCount}
                        </span>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Results Header */}
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {isLoading ? 'Updating results...' : `${pagination.total} properties found`}
                </p>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <label htmlFor="sort-properties" className="whitespace-nowrap text-sm text-muted-foreground">{t.common.properties.sortBy}</label>
                    <Select
                      id="sort-properties"
                      value={`${localSearchParams.sortBy}-${localSearchParams.sortOrder}`}
                      onChange={(event) => handleSortChange(event.target.value)}
                      className="w-full sm:w-56"
                    >
                      <option value="createdAt-desc">Newest first</option>
                      <option value="createdAt-asc">Oldest first</option>
                      <option value="rent-asc">Rent: low to high</option>
                      <option value="rent-desc">Rent: high to low</option>
                      <option value="bedrooms-desc">Most bedrooms</option>
                      <option value="viewCount-desc">Most viewed</option>
                      <option value="favouriteCount-desc">Most saved</option>
                    </Select>
                  </div>
                  <div
                    className="rounded-lg border border-border bg-background/95 p-1 shadow-sm"
                    role="group"
                    aria-label="Property view"
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-pressed={viewMode === 'list'}
                        className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                      >
                        <List className="h-4 w-4" />
                        List
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('map')}
                        aria-pressed={viewMode === 'map'}
                        className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'map' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                      >
                        <Map className="h-4 w-4" />
                        Map
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Results */}
              {viewMode === 'map' ? (
                <div className="rounded-xl border border-border/80 overflow-hidden" style={{ height: 'calc(100vh - 280px)', minHeight: '500px' }}>
                  <PropertyMap properties={properties} height="100%" />
                </div>
              ) : isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <PropertyCardSkeleton key={i} />
                  ))}
                </div>
              ) : properties.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-muted-foreground mb-4">{t.common.properties.noResults}</div>
                  <Button variant="outline" onClick={handleClearFilters}>
                    {t.common.properties.clearFilters}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {properties.map((property) => (
                      <Suspense key={property.id} fallback={<PropertyCardSkeleton />}>
                        <PropertyCard
                          property={property}
                          onToggleFavourite={isAuthenticated && user?.role === 'tenant' ? toggleFavourite : undefined}
                          isFavourited={isFavourited(property.id)}
                        />
                      </Suspense>
                    ))}
                  </div>

                  {/* Pagination */}
                  {pagination.totalPages > 1 && (
                    <div className="flex justify-center mt-8">
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          disabled={(pagination.page || 1) === 1}
                          onClick={() => setSearchParams(prev => ({ ...prev, page: (prev.page || 1) - 1 }))}
                        >
                          Previous
                        </Button>
                        {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
                          const pageNum = i + 1;
                          return (
                            <Button
                              key={pageNum}
                              variant={pagination.page === pageNum ? 'default' : 'outline'}
                              onClick={() => setSearchParams(prev => ({ ...prev, page: pageNum }))}
                            >
                              {pageNum}
                            </Button>
                          );
                        })}
                        <Button
                          variant="outline"
                          disabled={(pagination.page || 1) === (pagination.totalPages || 1)}
                          onClick={() => setSearchParams(prev => ({ ...prev, page: (prev.page || 1) + 1 }))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="relative pb-24">
            {/* Search Bar - Mobile */}
            <div className="mb-3 flex items-center gap-2">
              <form onSubmit={handleSearch} className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search location, area..."
                  className="pl-10 pr-4 h-11 rounded-2xl bg-muted/40 border-border/80 text-sm focus-visible:ring-1 focus-visible:ring-primary"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </form>
              <Button
                type="button"
                variant={activeFilterCount > 0 ? "default" : "outline"}
                size="icon"
                onClick={() => {
                  triggerHaptic();
                  setIsFilterOpen(true);
                }}
                className="relative h-11 w-11 rounded-2xl shrink-0"
                aria-label="Open filter options"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold h-4.5 w-4.5 rounded-full flex items-center justify-center shadow-xs">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </div>

            {/* Quick Filter Chips Rail - Mobile */}
            <div className="mb-1 flex items-center gap-2 overflow-x-auto pb-3 text-xs" aria-label="Quick property filters">
              {quickFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    chip.onClick();
                  }}
                  aria-pressed={chip.active}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 font-medium transition-colors active:scale-95 ${
                    chip.active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-muted'
                  }`}
                >
                  {chip.label}
                  {chip.count !== undefined && (
                    <span className={chip.active ? 'text-primary-foreground/75' : 'text-muted-foreground'}>
                      {chip.count}
                    </span>
                  )}
                </button>
              ))}
              {quickFiltersLoading && (
                <span className="shrink-0 text-muted-foreground" role="status">Loading suggestions...</span>
              )}
            </div>

            {/* Filter Bottom-Sheet Dialog - Mobile */}
            <Dialog open={isFilterOpen} onOpenChange={setIsFilterOpen}>
              <DialogContent className="space-y-4 max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <div className="flex items-center justify-between">
                    <DialogTitle className="text-lg font-bold">{t.common.properties.filters}</DialogTitle>
                    {activeFilterCount > 0 && (
                      <Button variant="ghost" size="sm" onClick={handleClearFilters} className="text-xs text-muted-foreground h-8 px-2">
                        <FilterX className="h-3.5 w-3.5 mr-1" />
                        {t.common.properties.clear} {t.common.actions.all}
                      </Button>
                    )}
                  </div>
                </DialogHeader>

                  <div className="space-y-4">
                    {/* Area */}
                    <div className="space-y-2">
                      <label htmlFor="filter-area-mobile" className="text-sm font-medium">Areas</label>
                      <Input
                        id="filter-area-mobile"
                        placeholder="e.g. Dhanmondi, Gulshan"
                        value={draftFilters.areas?.join(', ') ?? draftFilters.area ?? ''}
                        onChange={(event) => handleAreaFilterChange(event.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="filter-district-mobile" className="text-sm font-medium">District</label>
                      <Input
                        id="filter-district-mobile"
                        placeholder="e.g. Dhaka"
                        value={draftFilters.district ?? ''}
                        onChange={(event) => handleFilterChange('district', event.target.value || undefined)}
                      />
                    </div>

                    {/* City */}
                    <div className="space-y-2">
                      <label htmlFor="filter-city-mobile" className="text-sm font-medium">City</label>
                      <Input
                        id="filter-city-mobile"
                        placeholder="e.g. Dhaka"
                        value={draftFilters.city ?? ''}
                        onChange={(event) => handleFilterChange('city', event.target.value || undefined)}
                      />
                    </div>

                    {/* Property Type */}
                    <div className="space-y-2">
                      <label htmlFor="property-type-mobile" className="text-sm font-medium">{t.common.properties.propertyType}</label>
                      <Select
                        id="property-type-mobile"
                        value={draftFilters.propertyType ?? ''}
                        onChange={(event) => handleFilterChange('propertyType', (event.target.value || undefined) as PropertySearchFilters['propertyType'])}
                      >
                        <option value="">{t.common.properties.anyType}</option>
                        <option value="apartment">{t.common.properties.propertyTypes.apartment}</option>
                        <option value="flat">{t.common.properties.propertyTypes.flat}</option>
                        <option value="house">{t.common.properties.propertyTypes.house}</option>
                        <option value="studio">{t.common.properties.propertyTypes.studio}</option>
                        <option value="room">{t.common.properties.propertyTypes.room}</option>
                      </Select>
                    </div>

                    {/* Price Range */}
                    <div className="space-y-3">
                      <label className="text-sm font-medium">{t.common.properties.priceRange} (৳)</label>
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            min={rentRange.min}
                            max={rentRange.max}
                            step="1000"
                            placeholder={`Min (${formatCurrency(rentRange.min)})`}
                            value={draftFilters.minRent ?? ''}
                            onChange={(event) => handleFilterChange('minRent', event.target.value ? Number(event.target.value) : undefined)}
                            className={minRentOutOfRange ? 'border-destructive' : ''}
                          />
                          <Input
                            type="number"
                            min={rentRange.min}
                            max={rentRange.max}
                            step="1000"
                            placeholder={`Max (${formatCurrency(rentRange.max)})`}
                            value={draftFilters.maxRent ?? ''}
                            onChange={(event) => handleFilterChange('maxRent', event.target.value ? Number(event.target.value) : undefined)}
                            className={maxRentOutOfRange ? 'border-destructive' : ''}
                          />
                        </div>
                        {(minRentOutOfRange || maxRentOutOfRange) && (
                          <p className="text-xs text-destructive">
                            {t.common.properties.priceMustBeBetween} {formatCurrency(rentRange.min)} {t.common.properties.and} {formatCurrency(rentRange.max)}
                          </p>
                        )}
                        <RangeSlider
                          min={rentRange.min}
                          max={rentRange.max}
                          step={1000}
                          value={{
                            min: draftFilters.minRent ?? rentRange.min,
                            max: draftFilters.maxRent ?? rentRange.max,
                          }}
                          onChange={(range) => {
                            setDraftFilters(prev => ({
                              ...prev,
                              minRent: range.min === rentRange.min ? undefined : range.min,
                              maxRent: range.max === rentRange.max ? undefined : range.max,
                            }));
                          }}
                        />
                      </div>
                    </div>

                    {/* Bedrooms */}
                    <div className="space-y-2">
                      <label htmlFor="bedrooms-mobile" className="text-sm font-medium">Bedrooms</label>
                      <Select
                        id="bedrooms-mobile"
                        value={draftFilters.bedrooms?.toString() ?? ''}
                        onChange={(event) => handleFilterChange('bedrooms', event.target.value ? Number(event.target.value) : undefined)}
                      >
                        <option value="">Any</option>
                        {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}{count === 5 ? '+' : ''}</option>)}
                      </Select>
                    </div>

                    {/* Bathrooms */}
                    <div className="space-y-2">
                      <label htmlFor="bathrooms-mobile" className="text-sm font-medium">Bathrooms</label>
                      <Select
                        id="bathrooms-mobile"
                        value={draftFilters.bathrooms?.toString() ?? ''}
                        onChange={(event) => handleFilterChange('bathrooms', event.target.value ? Number(event.target.value) : undefined)}
                      >
                        <option value="">Any</option>
                        {[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count}{count === 4 ? '+' : ''}</option>)}
                      </Select>
                    </div>

                    {/* Available By */}
                    <div className="space-y-2">
                      <label htmlFor="availableBy-mobile" className="text-sm font-medium">Available By</label>
                      <Input
                        id="availableBy-mobile"
                        type="date"
                        value={draftFilters.availableBy ?? ''}
                        onChange={(event) => handleFilterChange('availableBy', event.target.value || undefined)}
                      />
                    </div>

                    {/* Amenities */}
                    <section className="space-y-3" aria-labelledby="amenity-filter-title-mobile">
                      <h2 id="amenity-filter-title-mobile" className="text-sm font-semibold">Amenities</h2>
                      {amenitiesLoading ? (
                        <p className="text-sm text-muted-foreground">Loading amenities...</p>
                      ) : amenities.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Amenities are unavailable right now.</p>
                      ) : (
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {amenities.map((amenity) => (
                            <label key={amenity.id} className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={draftFilters.amenities?.includes(amenity.id) ?? false}
                                onChange={(event) => handleAmenityChange(amenity.id, event.target.checked)}
                                className="h-4 w-4 accent-primary"
                              />
                              <span>{amenity.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </section>

                    {priceRangeInvalid && (
                      <p className="text-sm text-destructive" role="alert">Minimum rent must not exceed maximum rent.</p>
                    )}

                    <DialogFooter className="pt-2">
                      <Button
                        onClick={() => {
                          triggerHaptic();
                          handleApplyFilters();
                          setIsFilterOpen(false);
                        }}
                        disabled={priceRangeInvalid}
                        className="w-full h-11 rounded-xl font-bold bg-teal-600 hover:bg-teal-700 text-white"
                      >
                        {t.common.properties.applyFilters}
                      </Button>
                    </DialogFooter>
                  </div>
              </DialogContent>
            </Dialog>

            {/* Results Header - Mobile */}
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {isLoading ? t.common.messages.loading : `${pagination.total} ${t.common.properties.propertiesCount}`}
              </p>
              <Select
                value={`${localSearchParams.sortBy}-${localSearchParams.sortOrder}`}
                onChange={(event) => {
                  const [sortBy, sortOrder] = event.target.value.split('-');
                  setSearchParams(prev => ({
                    ...prev,
                    sortBy: sortBy as any,
                    sortOrder: sortOrder as any,
                    page: 1,
                  }));
                }}
                className="w-32"
              >
                <option value="createdAt-desc">Newest</option>
                <option value="createdAt-asc">Oldest</option>
                <option value="rent-asc">Rent ↑</option>
                <option value="rent-desc">Rent ↓</option>
                <option value="bedrooms-desc">Beds</option>
              </Select>
            </div>

            {/* Content: Map View or List View */}
            {viewMode === 'map' ? (
              <div className="mt-2 min-h-[22.5rem] overflow-hidden rounded-xl border border-border/80" style={{ height: 'min(65dvh, 36rem)' }}>
                <PropertyMap properties={properties} height="100%" />
              </div>
            ) : (
              <div>
                {/* Results - Mobile */}
                {isLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <PropertyCardSkeleton key={i} />
                    ))}
                  </div>
                ) : properties.length === 0 ? (
                  <div className="text-center py-16 bg-muted/20 rounded-2xl border border-dashed border-border/80 my-4">
                    <div className="text-base font-semibold text-foreground mb-1">{t.common.properties.noResults}</div>
                    <p className="text-xs text-muted-foreground mb-4">{t.common.properties.tryDifferentFilters}</p>
                    <Button variant="outline" size="sm" onClick={handleClearFilters} className="rounded-xl">
                      {t.common.properties.clearFilters}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {properties.map((property) => (
                      <Suspense key={property.id} fallback={<PropertyCardSkeleton />}>
                        <PropertyCard
                          property={property}
                          onToggleFavourite={isAuthenticated && user?.role === 'tenant' ? toggleFavourite : undefined}
                          isFavourited={isFavourited(property.id)}
                        />
                      </Suspense>
                    ))}
                  </div>
                )}

                {/* Pagination - Mobile */}
                {pagination.totalPages > 1 && (
                  <div className="flex justify-center mt-6">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={(pagination.page || 1) === 1}
                        onClick={() => setSearchParams(prev => ({ ...prev, page: (prev.page || 1) - 1 }))}
                      >
                        Previous
                      </Button>
                      <span className="flex items-center px-4 text-sm text-muted-foreground">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={(pagination.page || 1) === (pagination.totalPages || 1)}
                        onClick={() => setSearchParams(prev => ({ ...prev, page: (prev.page || 1) + 1 }))}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile map/list view control */}
            <div
              className="fixed left-1/2 z-30 -translate-x-1/2 rounded-lg border border-border bg-background/95 p-1 shadow-lg backdrop-blur"
              style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom, 0px))' }}
              role="group"
              aria-label="Property view"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setViewMode('list');
                  }}
                  aria-pressed={viewMode === 'list'}
                  className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  <List className="h-4 w-4" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setViewMode('map');
                  }}
                  aria-pressed={viewMode === 'map'}
                  className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'map' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  <Map className="h-4 w-4" />
                  Map
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}

export default function PropertiesPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PropertiesPageContent />
    </Suspense>
  );
}
