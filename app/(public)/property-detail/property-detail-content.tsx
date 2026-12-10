'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  MapPin,
  Bed,
  Bath,
  Maximize,
  Calendar,
  Heart,
  Share2,
  AlertCircle,
  Navigation,
  Edit,
  Trash2,
  FileText,
  User,
  Building2,
  Clock,
  Moon,
  Users,
  Home,
  Briefcase,
  HeartHandshake,
  Baby,
  CheckCircle2,
  XCircle,
  PawPrint,
  Cigarette,
  CigaretteOff,
  ShieldCheck,
  Layers,
  Sun,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useProperties } from '@/features/properties/property-service';
import { useAuth } from '@/features/auth/auth-context';
import { useFavourites } from '@/features/favourites/favourite-context';
import { useToast } from '@/components/shared/toast';
import { AmenityDisplay } from '@/components/shared/amenity-display';
import { useState, useEffect, useCallback } from 'react';
import { formatCurrency } from '@/lib/utils';
import { Property } from '@/types';
import dynamic from 'next/dynamic';
import { PropertyStatusPill } from '@/components/shared/property-status-pill';
import { VisitRequestDialog } from '@/components/features/visit-request-dialog';
import { ApplicationDialog } from '@/components/features/application-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

const PropertyMap = dynamic(
  () => import('@/components/shared/property-map').then((mod) => ({ default: mod.PropertyMap })),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-muted animate-pulse" />,
  },
);

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

// "3rd Floor", "Ground Floor". The total is shown as its own spec row, so we
// don't repeat "(out of N)" here — that was the text getting cut off on mobile.
function formatFloor(floor?: number | null): string {
  if (floor === null || floor === undefined) return '';
  if (floor === 0) return 'Ground Floor';
  const s = ['th', 'st', 'nd', 'rd'];
  const v = floor % 100;
  return `${floor}${s[(v - 20) % 10] || s[v] || s[0]} Floor`;
}

function formatTime12h(timeStr?: string | null): string {
  if (!timeStr) return '';
  const [hoursStr, minutesStr] = timeStr.split(':');
  const h = parseInt(hoursStr, 10);
  if (isNaN(h)) return timeStr;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  const m = minutesStr || '00';
  return `${h12}:${m} ${ampm}`;
}

// Short date ("Jan 2, 2027") so the stat card stays on one line on small phones.
function formatShortDate(value?: string | Date | null): string {
  if (!value) return 'Now';
  const d = new Date(value);
  if (isNaN(d.getTime())) return 'Now';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/* -------------------------------------------------------------------------- */
/*  Small presentational pieces                                               */
/* -------------------------------------------------------------------------- */

/** Top key stat (bedrooms, bathrooms, size, availability). */
function StatCard({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-h-[104px] flex-col items-center justify-center rounded-xl border border-border bg-muted/50 px-2 py-3 text-center sm:min-h-[116px] sm:p-4">
      <Icon className="mb-1.5 h-5 w-5 text-primary sm:h-6 sm:w-6" />
      <div className="text-lg font-bold leading-tight text-foreground sm:text-2xl">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{label}</div>
    </div>
  );
}

/**
 * Building / unit spec row.
 * Mobile  -> full-width row: icon + label on the left, value on the right (never truncated).
 * Desktop -> compact tile: icon, label above value.
 */
function SpecItem({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3 sm:py-0">
      <div className="shrink-0 rounded-lg border bg-background p-2">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 sm:flex-col sm:items-start sm:justify-center sm:gap-0">
        <span className="text-sm text-muted-foreground sm:text-xs">{label}</span>
        <span className="break-words text-right text-sm font-semibold capitalize text-foreground sm:text-left">
          {value}
        </span>
      </div>
    </div>
  );
}

/** Section heading with icon — keeps every section title the same size. */
function SectionTitle({ icon: Icon, children }: { icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {Icon && <Icon className="h-5 w-5 text-primary" />}
      <h3 className="text-base font-semibold text-foreground sm:text-lg">{children}</h3>
    </div>
  );
}

/** Tenant criteria tile. */
function CriteriaTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-xl border bg-card/60 p-3.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">{children}</div>
    </div>
  );
}

/** Child age-group chip. */
function AgeChip({ label, allowed }: { label: string; allowed: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs sm:text-sm ${
        allowed
          ? 'border-border bg-muted/40 text-foreground'
          : 'border-dashed bg-muted/20 text-muted-foreground line-through'
      }`}
    >
      <span className="min-w-0 break-words">{label}</span>
      {allowed ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <XCircle className="h-4 w-4 shrink-0 text-destructive" />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main component                                                            */
/* -------------------------------------------------------------------------- */

export function PropertyDetailContent({ propertyId }: { propertyId: string }) {
  const { fetchProperty } = useProperties();
  const { user, isAuthenticated } = useAuth();
  const { toggleFavourite, isFavourited } = useFavourites();
  const { showToast } = useToast();
  const [property, setProperty] = useState<Property | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [isTogglingFavourite, setIsTogglingFavourite] = useState(false);
  const [imageErrors, setImageErrors] = useState<Set<number>>(new Set());
  const [isVisitDialogOpen, setIsVisitDialogOpen] = useState(false);
  const [isApplicationDialogOpen, setIsApplicationDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [verifiedVisitId, setVerifiedVisitId] = useState<string | null>(null);
  const [landlordProfile, setLandlordProfile] = useState<any>(null);
  const [isLoadingLandlord, setIsLoadingLandlord] = useState(false);
  const [pendingVisitRequest, setPendingVisitRequest] = useState(false);
  const [pendingApplication, setPendingApplication] = useState(false);

  const isOwnProperty = Boolean(property?.landlordId && user?.id && property.landlordId === user.id);
  const isTenant = Boolean(user?.role?.includes('tenant'));
  const isLandlord = Boolean(user?.role?.includes('landlord'));

  // Validate UUID format
  const isValidUUID = (id: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  };

  const loadProperty = useCallback(async () => {
    // Skip loading if invalid UUID (placeholder)
    if (!isValidUUID(propertyId)) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const data = await fetchProperty(propertyId);
    setProperty(data);
    setIsLoading(false);

    if (data?.landlordId) {
      setIsLoadingLandlord(true);
      try {
        const profile = await apiClient.users.getPublicProfile(data.landlordId);
        setLandlordProfile(profile);
      } catch (error) {
        console.error('Failed to fetch landlord profile', error);
      } finally {
        setIsLoadingLandlord(false);
      }
    }
  }, [fetchProperty, propertyId]);

  const fetchVerifiedVisit = async (retryCount = 0) => {
    try {
      const visitsRes = await apiClient.visits.getMyVisits({ limit: 100 });
      const visits = Array.isArray(visitsRes) ? visitsRes : visitsRes.data;

      const verifiedVisit = visits.find(
        (v) => v.propertyId === propertyId && (v.status?.toLowerCase() === 'completed' || !!v.visitVerifiedAt),
      );
      setVerifiedVisitId(verifiedVisit?.id || null);

      // Check for pending visit request (API client normalizes status)
      const activeStatuses = ['pending', 'accepted', 'reschedule_proposed'];
      const pendingVisit = visits.find(
        (v) => v.propertyId === propertyId && activeStatuses.includes(v.status?.toLowerCase()),
      );

      // If no pending visit found and we haven't retried yet, retry after a short delay
      if (!pendingVisit && retryCount < 2) {
        setTimeout(() => fetchVerifiedVisit(retryCount + 1), 500);
        return;
      }

      setPendingVisitRequest(!!pendingVisit);
    } catch (error) {
      console.error('Failed to fetch verified visit', error);
    }
  };

  const fetchApplicationStatus = async () => {
    try {
      const appsRes = await apiClient.applications.getMyApplications({ limit: 100 });
      const applications = Array.isArray(appsRes) ? appsRes : appsRes.data;
      const pendingApp = applications.find(
        (a) => a.propertyId === propertyId && a.status !== 'withdrawn' && a.status !== 'rejected',
      );
      setPendingApplication(!!pendingApp);
    } catch (error) {
      console.error('Failed to fetch application status', error);
    }
  };

  useEffect(() => {
    loadProperty();
    if (isAuthenticated && user?.id && user.role?.includes('tenant')) {
      fetchVerifiedVisit();
      fetchApplicationStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadProperty, isAuthenticated, user?.id, user?.role]);

  useEffect(
    () =>
      subscribeToApiMutations(({ endpoint }) => {
        if (endpoint.includes('/properties')) void loadProperty();
      }),
    [loadProperty],
  );

  const handleToggleFavourite = async () => {
    if (!isAuthenticated) {
      showToast('warning', 'Please sign in to save properties');
      return;
    }
    setIsTogglingFavourite(true);
    try {
      const wasFavourited = isFavourited(propertyId);
      await toggleFavourite(propertyId);
      showToast('success', wasFavourited ? 'Removed from favourites' : 'Added to favourites');
    } catch (error) {
      showToast('error', 'Failed to update favourites');
    } finally {
      setIsTogglingFavourite(false);
    }
  };

  const handleImageError = (index: number) => {
    setImageErrors((prev) => new Set([...prev, index]));
  };

  const handleRequestVisit = () => {
    if (isOwnProperty) {
      showToast('warning', 'You cannot request a visit to your own property');
      return;
    }
    if (!isAuthenticated) {
      showToast('warning', 'Please sign in to request a visit');
      return;
    }
    setIsVisitDialogOpen(true);
  };

  const handleApply = () => {
    if (isOwnProperty) {
      showToast('warning', 'You cannot apply for your own property');
      return;
    }
    if (!isAuthenticated) {
      showToast('warning', 'Please sign in to apply');
      return;
    }
    if (pendingApplication) {
      showToast('warning', 'You already have a pending application for this property');
      return;
    }
    setIsApplicationDialogOpen(true);
  };

  const handleDeleteProperty = async () => {
    setIsDeleting(true);
    try {
      await apiClient.properties.delete(propertyId);
      showToast('success', 'Property deleted successfully');
      window.location.href = '/landlord/properties';
    } catch (error) {
      showToast('error', 'Failed to delete property');
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: property?.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast('success', 'Link copied to clipboard');
    } catch {
      // User cancelled the share sheet — nothing to do
    }
  };

  /* ------------------------------ Loading state ----------------------------- */

  if (isLoading) {
    return (
      <div className="w-full max-w-full overflow-x-hidden">
        <div className="container mx-auto px-4 py-6 sm:py-8">
          <div className="mb-6">
            <Skeleton variant="text" className="h-5 w-1/2 sm:w-1/4" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <Card>
                <CardContent className="p-0">
                  <Skeleton variant="rectangular" className="h-64 w-full sm:h-96" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="space-y-6 p-4 sm:p-6">
                  <Skeleton variant="text" className="h-8 w-3/4" />
                  <Skeleton variant="text" className="h-4 w-1/2" />
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4 sm:gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="rounded-lg bg-muted p-4 text-center">
                        <Skeleton variant="circular" className="mx-auto mb-2 h-6 w-6" />
                        <Skeleton variant="text" className="mx-auto h-6 w-8" />
                        <Skeleton variant="text" className="mx-auto h-4 w-16" />
                      </div>
                    ))}
                  </div>
                  <Skeleton variant="text" className="h-5 w-1/4" />
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-4 w-3/4" />
                </CardContent>
              </Card>
            </div>
            <div className="space-y-6">
              <Card>
                <CardContent className="space-y-4 p-6">
                  <Skeleton variant="text" className="h-8 w-1/2" />
                  <Skeleton variant="text" className="h-4 w-1/4" />
                  <Skeleton variant="rectangular" className="h-10 w-full" />
                  <Skeleton variant="rectangular" className="h-10 w-full" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Not found state --------------------------- */

  if (!property) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="py-12 text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h2 className="mb-2 text-xl font-semibold text-foreground">Property Not Found</h2>
          <p className="mb-4 text-muted-foreground">
            The property you&apos;re looking for doesn&apos;t exist or has been removed.
          </p>
          <Button asChild>
            <Link href="/properties">Browse Properties</Link>
          </Button>
        </div>
      </div>
    );
  }

  /* ------------------------------ Derived values ---------------------------- */

  const primaryPhoto = property.photos.find((p) => p.isPrimary) || property.photos[0];
  const locationLabel = Array.from(
    new Set([property.address, property.area, property.district, property.city].filter(Boolean)),
  ).join(', ');
  const hasCoords = property.lat !== undefined && property.lng !== undefined;
  const directionsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${property.lat},${property.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${property.address}, ${property.area}`)}`;

  const activeLandlord =
    landlordProfile ||
    (property.landlord
      ? {
          fullName: property.landlord.fullName || 'Landlord',
          avatarUrl: property.landlord.avatarUrl,
          memberSince: property.createdAt ? new Date(property.createdAt).getFullYear().toString() : '2026',
          landlordInfo: null,
        }
      : null);

  const showTenantActions = isTenant && !isOwnProperty && property.status === 'available';
  const hasChildAges = property.minChildrenAge !== undefined || property.maxChildrenAge !== undefined;

  return (
    <>
      <div className="w-full max-w-full overflow-x-hidden">
        {/* Extra bottom padding on mobile so the sticky CTA bar never covers content */}
        <div className="container mx-auto px-4 py-5 pb-28 sm:py-8 lg:pb-8">
          {/* Breadcrumb: long titles truncate instead of breaking the layout */}
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex min-w-0 items-center text-sm text-muted-foreground sm:mb-6"
          >
            <Link href="/" className="shrink-0 hover:text-primary">
              Home
            </Link>
            <span className="mx-2 shrink-0">/</span>
            <Link href="/properties" className="shrink-0 hover:text-primary">
              Properties
            </Link>
            <span className="mx-2 shrink-0">/</span>
            <span className="min-w-0 truncate text-foreground">{property.title}</span>
          </nav>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            {/* ============================ Main content ============================ */}
            <div className="min-w-0 space-y-6 lg:col-span-2">
              {/* Photo Gallery */}
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="relative">
                    {property.photos.length === 0 || imageErrors.has(selectedPhoto) ? (
                      <div className="flex h-64 w-full items-center justify-center bg-muted sm:h-96">
                        <div className="text-center text-muted-foreground">
                          <AlertCircle className="mx-auto mb-2 h-12 w-12" />
                          <p>Image not available</p>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={property.photos[selectedPhoto]?.url || primaryPhoto?.url}
                        alt={property.title}
                        className="h-64 w-full object-cover sm:h-96"
                        onError={() => handleImageError(selectedPhoto)}
                      />
                    )}
                    {/* Photo counter */}
                    {property.photos.length > 1 && !imageErrors.has(selectedPhoto) && (
                      <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                        {selectedPhoto + 1} / {property.photos.length}
                      </span>
                    )}
                  </div>
                  {property.photos.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto p-3 sm:p-4">
                      {property.photos.map((photo, index: number) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setSelectedPhoto(index)}
                          aria-label={`Show photo ${index + 1}`}
                          aria-current={selectedPhoto === index}
                          className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 transition-all sm:h-20 sm:w-28 ${
                            selectedPhoto === index
                              ? 'border-primary'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          {!imageErrors.has(index) ? (
                            <img
                              src={photo.url}
                              alt={photo.caption}
                              className="h-full w-full object-cover"
                              onError={() => handleImageError(index)}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-muted">
                              <AlertCircle className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Property Details */}
              <Card>
                <CardHeader className="space-y-2 px-4 pb-3 pt-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="min-w-0 flex-1 break-words text-xl sm:text-2xl">
                      {property.title}
                    </CardTitle>
                    <PropertyStatusPill status={property.status} className="mt-1 shrink-0" />
                  </div>
                  <div className="flex items-start text-sm text-muted-foreground sm:text-base">
                    <MapPin className="mr-1.5 mt-0.5 h-4 w-4 shrink-0 sm:mt-1" />
                    <span className="min-w-0 break-words">{locationLabel}</span>
                  </div>
                  {/* Price shows first on mobile (desktop has it in the sidebar) */}
                  <div className="pt-1 text-2xl font-bold text-primary lg:hidden">
                    {formatCurrency(property.rent)}
                    <span className="ml-1 text-sm font-normal text-muted-foreground">/ month</span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-7 px-4 pb-5 pt-0 sm:p-6 sm:pt-0">
                  {/* Primary key stats */}
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
                    <StatCard icon={Bed} value={property.bedrooms} label="Bedrooms" />
                    <StatCard icon={Bath} value={property.bathrooms} label="Bathrooms" />
                    <StatCard icon={Maximize} value={property.size ?? 'N/A'} label="Sq Ft" />
                    <StatCard
                      icon={Calendar}
                      value={<span className="whitespace-nowrap">{formatShortDate(property.availableFrom)}</span>}
                      label="Available from"
                    />
                  </div>

                  {/* Building & unit specs */}
                  <div className="space-y-3">
                    <SectionTitle>Building & Unit</SectionTitle>
                    <div className="divide-y divide-border/70 rounded-xl border border-border/80 bg-muted/30 px-3.5 sm:grid sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:p-4">
                      {property.floor !== undefined && property.floor !== null && (
                        <SpecItem icon={Layers} label="Floor Level" value={formatFloor(property.floor)} />
                      )}
                      <SpecItem icon={Home} label="Property Type" value={property.propertyType || 'Apartment'} />
                      {property.balconyCount !== undefined && property.balconyCount !== null && (
                        <SpecItem
                          icon={Sun}
                          label="Balconies"
                          value={`${property.balconyCount} ${property.balconyCount === 1 ? 'balcony' : 'balconies'}`}
                        />
                      )}
                      {property.totalFloors !== undefined && property.totalFloors !== null && (
                        <SpecItem icon={Building2} label="Total Floors" value={`${property.totalFloors} floors`} />
                      )}
                      <SpecItem
                        icon={ShieldCheck}
                        label="Security Deposit"
                        value={property.deposit ? formatCurrency(property.deposit) : 'Negotiable / None'}
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-2">
                    <SectionTitle>Description</SectionTitle>
                    <p className="break-words text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                      {property.description}
                    </p>
                  </div>

                  {/* Tenant Eligibility & Preferences */}
                  <div className="space-y-3 border-t pt-6">
                    <SectionTitle icon={Users}>Tenant Eligibility & Criteria</SectionTitle>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <CriteriaTile label="Tenant Category">
                        {property.allowedFamilyType === 'FAMILY' && (
                          <Badge className="bg-emerald-600 font-medium text-white hover:bg-emerald-700">
                            Family Only
                          </Badge>
                        )}
                        {property.allowedFamilyType === 'BACHELOR' && (
                          <Badge className="bg-purple-600 font-medium text-white hover:bg-purple-700">
                            Bachelors Welcome
                          </Badge>
                        )}
                        {property.allowedFamilyType === 'SUBLET' && (
                          <Badge className="bg-sky-600 font-medium text-white hover:bg-sky-700">Sublet Only</Badge>
                        )}
                        {(!property.allowedFamilyType || property.allowedFamilyType === 'ANY') && (
                          <Badge variant="outline" className="whitespace-normal font-medium text-foreground">
                            Open to All (Family / Bachelor)
                          </Badge>
                        )}
                      </CriteriaTile>

                      <CriteriaTile label="Allowed Occupation">
                        <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-words">
                          {property.allowedOccupation === 'WORKING' && 'Job Holders / Professionals Only'}
                          {property.allowedOccupation === 'STUDENT' && 'Students Only'}
                          {property.allowedOccupation === 'BOTH' && 'Students or Professionals'}
                          {(!property.allowedOccupation || property.allowedOccupation === 'ANY') &&
                            'Any Occupation'}
                        </span>
                      </CriteriaTile>

                      <CriteriaTile label="Marital Status">
                        <HeartHandshake className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-words">
                          {property.allowedMaritalStatus === 'MARRIED' && 'Married Couples Only'}
                          {property.allowedMaritalStatus === 'SINGLE' && 'Single Tenants Only'}
                          {property.allowedMaritalStatus === 'DIVORCED' && 'Divorced'}
                          {(!property.allowedMaritalStatus || property.allowedMaritalStatus === 'ANY') &&
                            'Any Marital Status'}
                        </span>
                      </CriteriaTile>

                      {property.preferredGender && property.preferredGender !== 'ANY' && (
                        <CriteriaTile label="Preferred Gender">
                          {property.preferredGender === 'MALE'
                            ? 'Male Tenants Only'
                            : property.preferredGender === 'FEMALE'
                              ? 'Female Tenants Only'
                              : 'Any Gender'}
                        </CriteriaTile>
                      )}

                      {property.maxOccupancy ? (
                        <CriteriaTile label="Maximum Total Occupancy">
                          Up to {property.maxOccupancy} persons
                        </CriteriaTile>
                      ) : null}
                    </div>
                  </div>

                  {/* House Rules & Timing Guidelines */}
                  <div className="space-y-3 border-t pt-6">
                    <SectionTitle icon={Clock}>House Rules & Timings</SectionTitle>

                    {/* Strict return time / curfew */}
                    {property.strictReturnTime ? (
                      <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 dark:bg-amber-950/20">
                        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                            {property.minReturnTime
                              ? `Gate closes at ${formatTime12h(property.minReturnTime)} (strict return enforced)`
                              : 'Strict return time is enforced'}
                          </div>
                          {property.minReturnTime && (
                            <div className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-300/80">
                              The main gate is locked at this time. Tenants must return before then.
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 rounded-xl border bg-card/60 p-3.5 text-sm text-muted-foreground">
                        <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>No gate-closing curfew. 24/7 entry allowed.</span>
                      </div>
                    )}

                    {/* Quiet hours */}
                    {property.quietHoursStart && property.quietHoursEnd && (
                      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 dark:bg-indigo-950/20">
                        <Moon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-indigo-950 dark:text-indigo-200">
                            Quiet hours: {formatTime12h(property.quietHoursStart)} –{' '}
                            {formatTime12h(property.quietHoursEnd)}
                          </div>
                          <div className="mt-0.5 text-xs text-indigo-800/80 dark:text-indigo-300/80">
                            Please keep noise low and respect your neighbours during these hours.
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Pet & smoking policies */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 ${
                          property.allowPets ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-border bg-card/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <PawPrint
                            className={`h-4 w-4 shrink-0 ${property.allowPets ? 'text-emerald-600' : 'text-muted-foreground'}`}
                          />
                          <span className="text-sm font-medium text-foreground">Pet policy</span>
                        </div>
                        <Badge
                          variant={property.allowPets ? 'default' : 'secondary'}
                          className={property.allowPets ? 'bg-emerald-600 text-white' : ''}
                        >
                          {property.allowPets ? 'Pets allowed' : 'No pets'}
                        </Badge>
                      </div>

                      <div
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 ${
                          property.allowSmoking
                            ? 'border-amber-500/30 bg-amber-500/5'
                            : 'border-rose-500/30 bg-rose-500/5'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {property.allowSmoking ? (
                            <Cigarette className="h-4 w-4 shrink-0 text-amber-600" />
                          ) : (
                            <CigaretteOff className="h-4 w-4 shrink-0 text-rose-600" />
                          )}
                          <span className="text-sm font-medium text-foreground">Smoking policy</span>
                        </div>
                        <Badge
                          variant={property.allowSmoking ? 'secondary' : 'error'}
                          className={!property.allowSmoking ? 'bg-rose-600 text-white' : ''}
                        >
                          {property.allowSmoking ? 'Smoking permitted' : 'No smoking indoors'}
                        </Badge>
                      </div>
                    </div>

                    {/* Children & age guidelines */}
                    <div className="space-y-3 rounded-xl border bg-card/60 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <div className="flex items-center gap-2">
                          <Baby className="h-4 w-4 shrink-0 text-primary" />
                          <span className="text-sm font-medium text-foreground">Children & family age guidelines</span>
                        </div>
                        {hasChildAges && (
                          <span className="text-xs text-muted-foreground">
                            Ages {property.minChildrenAge ?? 0}–{property.maxChildrenAge ?? '17+'} yrs
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <AgeChip label="Infants (<2y)" allowed={property.allowInfants !== false} />
                        <AgeChip label="Toddlers (2-5y)" allowed={property.allowToddlers !== false} />
                        <AgeChip label="School (6-12y)" allowed={property.allowSchoolAge !== false} />
                        <AgeChip label="Teens (13-17y)" allowed={property.allowTeens !== false} />
                      </div>
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="border-t pt-6">
                    <AmenityDisplay amenities={property.amenities} />
                  </div>

                  {/* Custom rules */}
                  {property.rules && property.rules.length > 0 && (
                    <div className="space-y-3 border-t pt-6">
                      <SectionTitle>Additional Rules</SectionTitle>
                      <ul className="space-y-2">
                        {property.rules.map((rule: string, index: number) => (
                          <li key={index} className="flex items-start text-sm text-muted-foreground">
                            <AlertCircle className="mr-2 mt-0.5 h-4 w-4 shrink-0 text-warning" />
                            <span className="min-w-0 break-words">{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Custom preferences */}
                  {property.preferences && property.preferences.length > 0 && (
                    <div className="space-y-3 border-t pt-6">
                      <SectionTitle>Additional Preferences</SectionTitle>
                      <div className="flex flex-wrap gap-2">
                        {property.preferences.map((pref: string, index: number) => (
                          <Badge key={index} variant="secondary">
                            {pref}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* ============================== Sidebar =============================== */}
            {/* Sticky only on tall desktop screens (950px+) so it never overlaps */}
            <aside className="min-w-0 space-y-6 lg:self-start lg:[@media(min-height:950px)]:sticky lg:[@media(min-height:950px)]:top-24">
              <Card>
                <CardContent className="space-y-4 p-4 sm:p-6">
                  <div>
                    <div className="text-2xl font-bold text-primary sm:text-3xl">{formatCurrency(property.rent)}</div>
                    <div className="text-sm text-muted-foreground">per month</div>
                  </div>

                  {property.deposit && (
                    <div className="flex justify-between gap-4 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                      <span className="text-muted-foreground">Security deposit</span>
                      <span className="font-semibold text-foreground">{formatCurrency(property.deposit)}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {isTenant && (
                      <Button
                        variant={isFavourited(propertyId) ? 'default' : 'outline'}
                        size="sm"
                        onClick={handleToggleFavourite}
                        className="flex-1"
                        disabled={isTogglingFavourite}
                      >
                        <Heart className={`mr-2 h-4 w-4 ${isFavourited(propertyId) ? 'fill-current' : ''}`} />
                        {isTogglingFavourite ? 'Saving...' : isFavourited(propertyId) ? 'Saved' : 'Save'}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={handleShare} aria-label="Share this property">
                      <Share2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Tenant actions */}
                  {showTenantActions && (
                    <>
                      <Button className="w-full" onClick={handleRequestVisit} disabled={pendingVisitRequest}>
                        {pendingVisitRequest ? 'Already Requested' : 'Request Visit'}
                      </Button>
                      <Button
                        className="w-full"
                        variant="outline"
                        onClick={handleApply}
                        disabled={pendingApplication}
                      >
                        {pendingApplication ? 'Already Applied' : 'Apply Now'}
                      </Button>
                    </>
                  )}

                  {/* Landlord actions */}
                  {isLandlord && isOwnProperty && (
                    <div className="border-t pt-4">
                      <div className="flex gap-2">
                        <Button className="flex-1" variant="outline" asChild>
                          <Link href={`/landlord/properties/${propertyId}/edit`}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </Link>
                        </Button>
                        <Button className="flex-1" variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Directions */}
                  <Button className="w-full" variant="outline" asChild>
                    <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
                      <Navigation className="mr-2 h-4 w-4" />
                      Get Directions
                    </a>
                  </Button>
                </CardContent>
              </Card>

              {/* Map */}
              {hasCoords && (
                <Card className="overflow-hidden">
                  <CardContent className="p-0">
                    <div className="h-64 sm:h-80">
                      <PropertyMap properties={[property]} center={[property.lat!, property.lng!]} height="100%" />
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Landlord profile */}
              {activeLandlord && (
                <Card>
                  <CardHeader className="px-4 pb-3 pt-5 sm:p-6">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <User className="h-5 w-5" />
                      Landlord
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 px-4 pb-5 pt-0 sm:p-6 sm:pt-0">
                    {isLoadingLandlord ? (
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          {activeLandlord.avatarUrl ? (
                            <img
                              src={activeLandlord.avatarUrl}
                              alt={activeLandlord.fullName}
                              className="h-14 w-14 rounded-full border-2 border-border object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div
                            className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary/20 bg-primary/10 ${
                              activeLandlord.avatarUrl ? 'hidden' : ''
                            }`}
                          >
                            <User className="h-7 w-7 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold text-foreground">{activeLandlord.fullName}</div>
                            <div className="text-sm text-muted-foreground">
                              Member since {activeLandlord.memberSince}
                            </div>
                          </div>
                        </div>
                        {activeLandlord.landlordInfo && (
                          <div className="space-y-2 border-t pt-3">
                            {activeLandlord.landlordInfo.businessName && (
                              <div className="flex items-center gap-2 text-sm">
                                <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="text-foreground">{activeLandlord.landlordInfo.businessName}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-2 text-sm">
                              <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <span className="text-foreground">
                                {activeLandlord.landlordInfo.propertyCount}{' '}
                                {activeLandlord.landlordInfo.propertyCount === 1 ? 'property' : 'properties'} listed
                              </span>
                            </div>
                            {activeLandlord.landlordInfo.bio && (
                              <p className="text-sm text-muted-foreground">{activeLandlord.landlordInfo.bio}</p>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Documents */}
              {property.documents && property.documents.length > 0 && (
                <Card>
                  <CardHeader className="px-4 pb-3 pt-5 sm:p-6">
                    <CardTitle className="text-lg">Documents</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 px-4 pb-5 pt-0 sm:p-6 sm:pt-0">
                    {property.documents.map((doc: any) => (
                      <Button key={doc.id} variant="ghost" className="w-full justify-start" asChild>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer">
                          <FileText className="mr-2 h-4 w-4 shrink-0" />
                          <span className="truncate">{doc.name}</span>
                        </a>
                      </Button>
                    ))}
                  </CardContent>
                </Card>
              )}
            </aside>
          </div>
        </div>
      </div>

      {/* ===================== Mobile sticky bottom CTA bar ===================== */}
      {/* Price on the left, both primary actions on the right (Visit + Apply).
          Save lives in the sidebar card, so the bar stays uncluttered at 360px. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border/80 bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="min-w-0">
          <div className="truncate text-lg font-extrabold leading-none text-primary">
            {formatCurrency(property.rent)}
          </div>
          <div className="mt-1 truncate text-[11px] font-medium text-muted-foreground">per month</div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {showTenantActions ? (
            <>
              <Button
                variant="outline"
                onClick={handleApply}
                disabled={pendingApplication}
                className="h-11 rounded-xl px-4 text-sm font-semibold"
              >
                {pendingApplication ? 'Applied' : 'Apply'}
              </Button>
              <Button
                onClick={handleRequestVisit}
                disabled={pendingVisitRequest}
                className="h-11 rounded-xl px-4 text-sm font-semibold shadow-md"
              >
                {pendingVisitRequest ? 'Requested' : 'Request Visit'}
              </Button>
            </>
          ) : isLandlord && isOwnProperty ? (
            <Button asChild className="h-11 rounded-xl px-6 text-sm font-semibold shadow-md">
              <Link href={`/landlord/properties/${propertyId}/edit`}>Edit</Link>
            </Button>
          ) : !isAuthenticated ? (
            <Button asChild className="h-11 rounded-xl px-6 text-sm font-semibold shadow-md">
              <Link href="/login">Sign In</Link>
            </Button>
          ) : null}
        </div>
      </div>

      {/* ================================ Dialogs =============================== */}
      <VisitRequestDialog
        open={isVisitDialogOpen}
        onOpenChange={setIsVisitDialogOpen}
        propertyId={propertyId}
        propertyTitle={property.title}
        landlordId={property.landlordId}
        onSuccess={async () => {
          // Always refresh the visit status to get the actual state
          await fetchVerifiedVisit();
        }}
      />

      <ApplicationDialog
        open={isApplicationDialogOpen}
        onOpenChange={setIsApplicationDialogOpen}
        propertyId={propertyId}
        propertyTitle={property.title}
        propertyRent={property.rent}
        verifiedVisitId={verifiedVisitId || undefined}
        onSuccess={() => {
          fetchApplicationStatus();
        }}
      />

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Property</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this property? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteProperty} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}