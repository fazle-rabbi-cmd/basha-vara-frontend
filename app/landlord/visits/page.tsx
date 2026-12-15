'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Calendar, Clock, MapPin, Check, X, Calendar as CalendarIcon, User, FileText, MessageSquare, Video, Shield, Users, CheckCircle2, Eye, ExternalLink, LayoutList, LayoutGrid } from 'lucide-react';
import { UserContactDisplay } from '@/components/shared/user-contact-display';
import { VideoCallDialog } from '@/components/features/video-call/video-call-dialog';
import { OtpVerificationDialog } from '@/components/features/visit/otp-verification-dialog';
import { LandlordVisitTimeline } from '@/components/features/landlord/landlord-visit-timeline';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useVisits } from '@/features/visits/visit-service';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { VisitRequest, Property } from '@/types';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

interface TenantInfo {
  id: string;
  name: string;
  avatarUrl?: string;
  email?: string;
  phone?: string;
  emailVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
  phoneVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
  documents?: any[];
  detailsLoaded?: boolean;
  tenantInfo?: {
    occupation?: string;
    householdSize?: number;
    hasPets?: boolean;
    petType?: string;
    smokingStatus?: string;
    budgetMin?: number;
    budgetMax?: number;
    bio?: string;
    fullProfileShared?: boolean;
    maritalStatus?: string;
    hasChildren?: boolean;
    childrenCount?: number;
    youngestChildAge?: number;
    oldestChildAge?: number;
    returnTimePreference?: string;
    gender?: string;
    religion?: string;
    nationality?: string;
    homeDistrict?: string;
  };
}
import { useEffect, useState, useRef, useCallback, Suspense, Fragment } from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useSearchParams } from 'next/navigation';

const VISIT_PAGE_SIZES = [10, 25, 50] as const;

function LandlordVisitsContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const propertyIdFilter = searchParams.get('propertyId');
  const { acceptVisit, declineVisit } = useVisits(user?.id || '', 'landlord');
  const { showToast } = useToast();
  const { openChat } = useChatWidget();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit: pageSize, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 25,
    allowedLimits: VISIT_PAGE_SIZES,
  });

  const statusFilter = searchParams.get('status') || 'all';
  const searchQuery = searchParams.get('search') || '';

  const [visitDetails, setVisitDetails] = useState<Array<VisitRequest & { property?: Property; tenant?: TenantInfo }>>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
  const [visitToDecline, setVisitToDecline] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterPropertyTitle, setFilterPropertyTitle] = useState<string | null>(null);
  const [expandedVisitIds, setExpandedVisitIds] = useState<Set<string>>(new Set());
  const [detailLoadingIds, setDetailLoadingIds] = useState<Set<string>>(new Set());
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [videoCallDialogOpen, setVideoCallDialogOpen] = useState(false);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<any>(null);
  const [selectedTenantVisit, setSelectedTenantVisit] = useState<(VisitRequest & { property?: Property; tenant?: TenantInfo }) | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<any>(null);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');

  const loadVisits = useCallback(async () => {
    if (!user?.id) return;
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      const result = await apiClient.visits.getLandlordVisits(
        {
          page,
          pageSize,
          status: statusFilter === 'all' ? undefined : (statusFilter as 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled' | 'expired'),
          search: searchQuery || undefined,
          propertyId: propertyIdFilter || undefined,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;
      setVisitDetails(result.data as any);
      setPagination({
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      });
      setHasLoadedOnce(true);
    } catch (err: any) {
      if (err?.name === 'AbortError' || !req.isCurrent()) return;
      setFetchError(err instanceof Error ? err.message : 'Failed to load visit requests');
      setHasLoadedOnce(true);
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [user?.id, beginRequest, page, pageSize, statusFilter, searchQuery, propertyIdFilter]);

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    if (!propertyIdFilter) {
      setFilterPropertyTitle(null);
      return;
    }
    apiClient.properties.getById(propertyIdFilter)
      .then((property) => {
        if (active) setFilterPropertyTitle(property.title);
      })
      .catch(() => {
        if (active) setFilterPropertyTitle(null);
      });
    return () => {
      active = false;
    };
  }, [propertyIdFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next === searchQuery) return;
      updateQueryParams({ search: next || undefined, page: 1 }, 'replace');
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, updateQueryParams]);

  useEffect(() => {
    if (user?.id) loadVisits();
  }, [user?.id, loadVisits]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (!endpoint.includes('/visits')) return;
    clearCache();
    void loadVisits();
  }), [loadVisits]);

  const handleAcceptVisit = async (visitId: string) => {
    setIsProcessing(true);
    try {
      await acceptVisit(visitId);
      showToast('success', 'Visit request accepted');
      await loadVisits();
    } catch (error) {
      showToast('error', 'Failed to accept visit request');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeclineClick = (visitId: string) => {
    setVisitToDecline(visitId);
    setDeclineDialogOpen(true);
  };

  const handleConfirmDecline = async () => {
    if (!visitToDecline) return;

    setIsProcessing(true);
    try {
      await declineVisit(visitToDecline);
      showToast('success', 'Visit request declined');
      await loadVisits();
    } catch (error) {
      showToast('error', 'Failed to decline visit request');
    } finally {
      setIsProcessing(false);
      setDeclineDialogOpen(false);
      setVisitToDecline(null);
    }
  };

  const openTenantProfile = async (visitId: string) => {
    const visit = visitDetails.find((item) => item.id === visitId);
    if (!visit?.tenant) return;

    setSelectedTenantVisit(visit);
    setProfileLoading(true);
    try {
      const [publicProfile, tenantContact, documents] = await Promise.all([
        apiClient.users.getPublicProfile(visit.tenantId).catch(() => null),
        apiClient.users.getById(visit.tenantId).catch(() => null),
        apiClient.userDocuments.getUserDocuments(visit.tenantId).catch(() => []),
      ]);

      const enrichedVisit: VisitRequest & { property?: Property; tenant?: TenantInfo } = {
        ...visit,
        tenant: {
          ...visit.tenant,
          name: publicProfile?.fullName || tenantContact?.name || visit.tenant.name,
          avatarUrl: publicProfile?.avatarUrl || tenantContact?.avatarUrl,
          email: tenantContact?.email,
          phone: tenantContact?.phone,
          emailVisibility: tenantContact?.emailVisibility,
          phoneVisibility: tenantContact?.phoneVisibility,
          documents,
          detailsLoaded: true,
        },
      };
      setSelectedTenantVisit(enrichedVisit);
      setVisitDetails((previous) => previous.map((item) => item.id === visitId ? enrichedVisit : item));
    } finally {
      setProfileLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (isLoading && !hasLoadedOnce) {
    return (
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-32" />
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Visit</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[1, 2, 3].map((i) => (
                    <tr key={i}>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-32" /></td>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-24" /></td>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-20" /></td>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-16" /></td>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-16" /></td>
                      <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-20 ml-auto" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
    );
  }

  return (
    <>
        <div>
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {filterPropertyTitle ? `Visit Requests: ${filterPropertyTitle}` : 'Visit Requests'}
            </h1>
            <p className="text-muted-foreground">
              {filterPropertyTitle
                ? `Visit requests for this specific property`
                : 'Manage incoming property visit requests from tenants'}
            </p>
            {filterPropertyTitle && (
              <Button variant="ghost" size="sm" asChild className="mt-2">
                <Link href="/landlord/visits">View All Visit Requests</Link>
              </Button>
            )}
          </div>

          <DashboardListToolbar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Search tenant, property, or area..."
            onRefresh={loadVisits}
            isRefreshing={isLoading}
            actions={
              <Button
                variant="outline"
                size="icon"
                onClick={() => setViewMode(viewMode === 'table' ? 'timeline' : 'table')}
                title={viewMode === 'table' ? 'Timeline view' : 'Table view'}
              >
                {viewMode === 'table' ? <LayoutGrid className="h-4 w-4" /> : <LayoutList className="h-4 w-4" />}
              </Button>
            }
            filters={[
              ['all', 'All'],
              ['pending', 'Pending'],
              ['accepted', 'Accepted'],
              ['declined', 'Declined'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
              ['expired', 'Expired'],
            ].map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={statusFilter === value ? 'default' : 'outline'}
                size="sm"
                onClick={() => updateQueryParams({ status: value === 'all' ? undefined : value, page: 1 })}
                aria-pressed={statusFilter === value}
              >
                {label}
              </Button>
            ))}
          />

          <div ref={resultsTopRef} className="mb-4 text-sm text-muted-foreground" aria-live="polite">
            {isLoading ? 'Updating…' : `${pagination.total} visit requests`}
          </div>

        {fetchError ? (
          <DashboardFetchError
            message={fetchError}
            onRetry={loadVisits}
            isRetrying={isLoading}
          />
        ) : visitDetails.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <CalendarIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">No visit requests yet</h2>
              <p className="text-muted-foreground mb-6">
                Visit requests from interested tenants will appear here
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
          {viewMode === 'timeline' ? (
            <LandlordVisitTimeline
              visits={visitDetails}
              onAccept={handleAcceptVisit}
              onDecline={handleDeclineClick}
              onMessageTenant={openChat}
              onVideoCall={(visitId) => { setSelectedVisitId(visitId); setVideoCallDialogOpen(true); }}
              onCheckIn={(visit) => { setSelectedVisit(visit); setOtpDialogOpen(true); }}
              onViewTenantProfile={openTenantProfile}
              onViewProperty={(propertyId) => window.open(`/property-detail?id=${propertyId}`, '_blank')}
              isProcessing={isProcessing}
            />
          ) : (
          <>
          {false && (
          <div className="space-y-3" role="list" aria-label="Visit requests">
            {visitDetails.map((visit) => (
              <Card key={visit.id} role="listitem" className="overflow-hidden shadow-sm">
                <CardContent className="p-0">
                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                        <div className="flex-1 min-w-0">
                          {/* Property Title & Status */}
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-foreground text-lg truncate">
                              {visit.property?.title}
                            </h3>
                            <Badge
                              variant={getStatusBadgeVariant(visit.status)}
                              className="shrink-0"
                            >
                              {visit.status.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase())}
                            </Badge>
                          </div>
                          <p className="mb-2 text-xs text-muted-foreground">
                            Requested by <span className="font-medium text-foreground">{visit.tenant?.name || 'Tenant'}</span>
                          </p>

                          {/* Location */}
                          <div className="flex items-center text-sm text-muted-foreground mb-3">
                            <MapPin className="h-4 w-4 mr-1" />
                            {visit.property?.area}
                          </div>

                          {/* Visit Details Grid */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                            <div className="flex items-center gap-2 text-sm">
                              <Calendar className="h-4 w-4 text-primary" />
                              <div>
                                <div className="text-xs text-muted-foreground">Date</div>
                                <div className="font-medium">{formatDate(visit.requestedDate)}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <Clock className="h-4 w-4 text-primary" />
                              <div>
                                <div className="text-xs text-muted-foreground">Time</div>
                                <div className="font-medium">{visit.requestedTime}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <Video className="h-4 w-4 text-primary" />
                              <div>
                                <div className="text-xs text-muted-foreground">Type</div>
                                <div className="font-medium">{visit.visitType === 'IN_PERSON' ? 'In-Person' : 'Video Call'}</div>
                              </div>
                            </div>
                            {visit.visitType === 'IN_PERSON' && (
                              <div className="flex items-center gap-2 text-sm">
                                <Users className="h-4 w-4 text-primary" />
                                <div>
                                  <div className="text-xs text-muted-foreground">Guests</div>
                                  <div className="font-medium">{visit.guestCount || 1}</div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Tenant Information Section */}
                          {expandedVisitIds.has(visit.id) && visit.tenant && (
                            <div className="border-t border-border pt-3 mt-3">
                              <div className="flex items-center gap-2 mb-2">
                                <User className="h-4 w-4 text-primary" />
                                <span className="font-semibold text-sm">Tenant Information</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                <div className="text-muted-foreground">
                                  <span className="font-medium text-foreground">Name:</span> {visit.tenant.name}
                                </div>
                                {visit.tenant.tenantInfo?.occupation && (
                                  <div className="text-muted-foreground">
                                    <span className="font-medium text-foreground">Occupation:</span> {visit.tenant.tenantInfo.occupation}
                                  </div>
                                )}
                                {visit.tenant.tenantInfo?.householdSize && (
                                  <div className="text-muted-foreground">
                                    <span className="font-medium text-foreground">Household:</span> {visit.tenant.tenantInfo.householdSize} person(s)
                                  </div>
                                )}
                                {typeof visit.tenant.tenantInfo?.hasPets === 'boolean' && (
                                  <div className="text-muted-foreground">
                                    <span className="font-medium text-foreground">Pets:</span>{' '}
                                    {visit.tenant.tenantInfo.hasPets
                                      ? `Yes${visit.tenant.tenantInfo.petType ? ` (${visit.tenant.tenantInfo.petType.toLowerCase()})` : ''}`
                                      : 'No'}
                                  </div>
                                )}
                                {visit.tenant.tenantInfo?.smokingStatus && (
                                  <div className="text-muted-foreground">
                                    <span className="font-medium text-foreground">Smoking:</span>{' '}
                                    {visit.tenant.tenantInfo.smokingStatus.replaceAll('_', ' ').toLowerCase()}
                                  </div>
                                )}
                                {(visit.tenant.tenantInfo?.budgetMin !== undefined || visit.tenant.tenantInfo?.budgetMax !== undefined) && (
                                  <div className="text-muted-foreground">
                                    <span className="font-medium text-foreground">Monthly budget:</span>{' '}
                                    {visit.tenant.tenantInfo.budgetMin !== undefined ? formatCurrency(visit.tenant.tenantInfo.budgetMin) : 'No minimum'}
                                    {' - '}
                                    {visit.tenant.tenantInfo.budgetMax !== undefined ? formatCurrency(visit.tenant.tenantInfo.budgetMax) : 'No maximum'}
                                  </div>
                                )}
                                {visit.tenant.tenantInfo?.bio && (
                                  <div className="text-muted-foreground md:col-span-2">
                                    <span className="font-medium text-foreground">Bio:</span> {visit.tenant.tenantInfo.bio}
                                  </div>
                                )}
                                {visit.tenant.tenantInfo && !visit.tenant.tenantInfo.fullProfileShared && (
                                  <div className="text-xs text-muted-foreground md:col-span-2">
                                    Additional profile details remain private unless the tenant opts in.
                                  </div>
                                )}
                                {visit.tenant.tenantInfo?.fullProfileShared && (
                                  <section className="md:col-span-2 mt-2 border-t border-border pt-3" aria-label="Additional tenant profile details">
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Additional details shared by tenant</h4>
                                    <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                                      {visit.tenant.tenantInfo.maritalStatus && (
                                        <div><span className="font-medium text-foreground">Marital status:</span> {visit.tenant.tenantInfo.maritalStatus.toLowerCase()}</div>
                                      )}
                                      {typeof visit.tenant.tenantInfo.hasChildren === 'boolean' && (
                                        <div><span className="font-medium text-foreground">Children:</span> {visit.tenant.tenantInfo.hasChildren ? 'Yes' : 'No'}</div>
                                      )}
                                      {visit.tenant.tenantInfo.childrenCount !== undefined && (
                                        <div><span className="font-medium text-foreground">Number of children:</span> {visit.tenant.tenantInfo.childrenCount}</div>
                                      )}
                                      {visit.tenant.tenantInfo.youngestChildAge !== undefined && (
                                        <div><span className="font-medium text-foreground">Youngest child age:</span> {visit.tenant.tenantInfo.youngestChildAge}</div>
                                      )}
                                      {visit.tenant.tenantInfo.oldestChildAge !== undefined && (
                                        <div><span className="font-medium text-foreground">Oldest child age:</span> {visit.tenant.tenantInfo.oldestChildAge}</div>
                                      )}
                                      {visit.tenant.tenantInfo.returnTimePreference && (
                                        <div><span className="font-medium text-foreground">Typical return time:</span> {visit.tenant.tenantInfo.returnTimePreference}</div>
                                      )}
                                      {visit.tenant.tenantInfo.gender && (
                                        <div><span className="font-medium text-foreground">Gender:</span> {visit.tenant.tenantInfo.gender.toLowerCase()}</div>
                                      )}
                                      {visit.tenant.tenantInfo.religion && (
                                        <div><span className="font-medium text-foreground">Religion:</span> {visit.tenant.tenantInfo.religion}</div>
                                      )}
                                      {visit.tenant.tenantInfo.nationality && (
                                        <div><span className="font-medium text-foreground">Nationality:</span> {visit.tenant.tenantInfo.nationality}</div>
                                      )}
                                      {visit.tenant.tenantInfo.homeDistrict && (
                                        <div><span className="font-medium text-foreground">Home district:</span> {visit.tenant.tenantInfo.homeDistrict}</div>
                                      )}
                                    </div>
                                  </section>
                                )}
                                {(!visit.tenant.tenantInfo || (
                                  !visit.tenant.tenantInfo.occupation &&
                                  !visit.tenant.tenantInfo.householdSize &&
                                  visit.tenant.tenantInfo.hasPets === undefined &&
                                  !visit.tenant.tenantInfo.smokingStatus &&
                                  visit.tenant.tenantInfo.budgetMin === undefined &&
                                  visit.tenant.tenantInfo.budgetMax === undefined &&
                                  !visit.tenant.tenantInfo.bio
                                )) && (
                                    <div className="text-sm text-muted-foreground md:col-span-2">
                                      No rental profile details have been shared yet.
                                    </div>
                                  )}
                              </div>
                              <div className="mt-2">
                                <UserContactDisplay
                                  user={{
                                    email: visit.tenant.email || '',
                                    phone: visit.tenant.phone,
                                    emailVisibility: visit.tenant.emailVisibility,
                                    phoneVisibility: visit.tenant.phoneVisibility,
                                  }}
                                  showContactButton={visit.status === 'accepted'}
                                />
                              </div>
                            </div>
                          )}

                          {/* Documents Section */}
                          {expandedVisitIds.has(visit.id) && detailLoadingIds.has(visit.id) && (
                            <p className="mt-3 text-xs text-muted-foreground" role="status">Loading tenant contact and documents…</p>
                          )}
                          {expandedVisitIds.has(visit.id) && visit.tenant?.documents && visit.tenant.documents.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-border">
                              <p className="text-sm font-medium text-foreground mb-2">Tenant Documents</p>
                              <div className="space-y-2">
                                {visit.tenant.documents.map((doc: any) => (
                                  <a
                                    key={doc.id}
                                    href={doc.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 bg-muted rounded-md hover:bg-muted/80 transition-colors"
                                  >
                                    <FileText className="h-4 w-4 text-muted-foreground" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-medium truncate">{doc.fileName}</p>
                                      <p className="text-xs text-muted-foreground">{formatFileSize(doc.fileSize)}</p>
                                    </div>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Note */}
                          {visit.message && (
                            <div className="mt-3 text-sm text-muted-foreground bg-muted/50 p-2 rounded-md">
                              <span className="font-medium">Note:</span> {visit.message}
                            </div>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3 lg:border-t-0 lg:pt-0">
                          {(visit.status?.toLowerCase() === 'pending' || visit.status?.toLowerCase() === 'requested') && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleAcceptVisit(visit.id)}
                                disabled={isProcessing}
                                className="h-9 px-3 text-xs"
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Accept
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeclineClick(visit.id)}
                                disabled={isProcessing}
                                className="h-9 px-3 text-xs"
                              >
                                <X className="h-4 w-4 mr-1" />
                                Decline
                              </Button>
                            </>
                          )}
                          {visit.tenant && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openTenantProfile(visit.id)}
                                className="h-9 px-3 text-xs"
                              >
                                <Eye className="mr-1 h-4 w-4" />
                                View Profile
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openChat(visit.tenant!.id, visit.propertyId)}
                                className="h-9 px-3 text-xs"
                              >
                                <MessageSquare className="h-4 w-4 mr-1" />
                                Message
                              </Button>
                              {visit.status?.toLowerCase() === 'accepted' && visit.visitType === 'VIDEO_CALL' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedVisitId(visit.id);
                                    setVideoCallDialogOpen(true);
                                  }}
                                  className="h-9 px-3 text-xs"
                                >
                                  <Video className="h-4 w-4 mr-1" />
                                  Video Call
                                </Button>
                              )}
                              {visit.status?.toLowerCase() === 'accepted' && !visit.visitVerifiedAt && (
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="default"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedVisit(visit);
                                      setOtpDialogOpen(true);
                                    }}
                                    className="h-9 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
                                  >
                                    <Shield className="h-4 w-4 mr-1.5" />
                                    Check In Tenant
                                  </Button>
                                </div>
                              )}
                              {(visit.status?.toLowerCase() === 'completed' || visit.visitVerifiedAt) && (
                                <Badge variant="outline" className="h-9 px-3 text-xs flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 font-semibold">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  Tenant Verified ✓
                                </Badge>
                              )}
                            </>
                          )}
                          <Button variant="ghost" size="sm" asChild className="h-9 px-3 text-xs text-muted-foreground">
                            <Link href={`/property-detail?id=${visit.propertyId}`}>
                              Property
                            </Link>
                          </Button>
                        </div>
                      </div>
                </CardContent>
              </Card>
            ))}
          </div>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Visit</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visitDetails.map((visit) => (
                    <Fragment key={visit.id}>
                      <tr className="hover:bg-muted/20">
                        <td className="max-w-[220px] px-4 py-4 align-middle">
                          <Link href={`/property-detail?id=${visit.propertyId}`} className="block">
                            <p className="truncate font-semibold text-foreground">{visit.property?.title || 'Rental Property'}</p>
                            <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {visit.property?.area || 'Area not specified'}
                            </p>
                          </Link>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <p className="font-medium text-foreground">{visit.tenant?.name || 'Tenant'}</p>
                          {visit.tenant?.tenantInfo?.occupation && (
                            <p className="mt-1 text-xs text-muted-foreground">{visit.tenant.tenantInfo.occupation}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <p className="flex items-center gap-1.5 font-medium text-foreground">
                            <Calendar className="h-3.5 w-3.5 text-primary" />
                            {formatDate(visit.requestedDate)}
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            {visit.requestedTime}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <p className="flex items-center gap-1.5 font-medium">
                            {visit.visitType === 'VIDEO_CALL' ? <Video className="h-3.5 w-3.5 text-primary" /> : <Users className="h-3.5 w-3.5 text-primary" />}
                            {visit.visitType === 'IN_PERSON' ? 'In person' : 'Video call'}
                          </p>
                          {visit.visitType === 'IN_PERSON' && (
                            <p className="mt-1 text-xs text-muted-foreground">{visit.guestCount || 1} guest(s)</p>
                          )}
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <Badge variant={getStatusBadgeVariant(visit.status)} className="whitespace-nowrap">
                            {visit.status.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase())}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <div className="flex justify-end gap-1.5">
                            {(visit.status?.toLowerCase() === 'pending' || visit.status?.toLowerCase() === 'requested') && (
                              <>
                                <Button variant="outline" size="sm" onClick={() => handleAcceptVisit(visit.id)} disabled={isProcessing}>
                                  <Check className="mr-1 h-3.5 w-3.5" /> Accept
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => handleDeclineClick(visit.id)} disabled={isProcessing}>
                                  <X className="mr-1 h-3.5 w-3.5" /> Decline
                                </Button>
                              </>
                            )}
                            {visit.status?.toLowerCase() === 'accepted' && visit.visitType === 'VIDEO_CALL' && (
                              <Button variant="ghost" size="sm" onClick={() => { setSelectedVisitId(visit.id); setVideoCallDialogOpen(true); }}>
                                <Video className="mr-1 h-3.5 w-3.5" /> Call
                              </Button>
                            )}
                            {visit.status?.toLowerCase() === 'accepted' && !visit.visitVerifiedAt && (
                              <Button variant="default" size="sm" onClick={() => { setSelectedVisit(visit); setOtpDialogOpen(true); }}>
                                <Shield className="mr-1 h-3.5 w-3.5" /> Check in
                              </Button>
                            )}
                            {visit.tenant && (
                              <Button variant="outline" size="sm" onClick={() => openTenantProfile(visit.id)}>
                                <Eye className="mr-1 h-3.5 w-3.5" />
                                View Profile
                              </Button>
                            )}
                            {visit.tenant && (
                              <Button variant="ghost" size="icon" onClick={() => openChat(visit.tenant!.id, visit.propertyId)} aria-label={`Message ${visit.tenant.name}`}>
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </>
          )}
          </>
        )}

        <Pagination
          page={pagination.page || page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pageSize}
          onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
          onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
          pageSizeOptions={[...VISIT_PAGE_SIZES]}
          itemLabel="requests"
          isLoading={isLoading}
          scrollTargetRef={resultsTopRef}
          ariaLabel="Visit request pagination"
        />
      </div>

      {/* Tenant Profile Dialog */}
      <Dialog open={!!selectedTenantVisit} onOpenChange={(open) => { if (!open) setSelectedTenantVisit(null); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {selectedTenantVisit?.tenant && (
            <>
              <DialogHeader className="border-b border-border pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
                      {selectedTenantVisit.tenant.avatarUrl ? (
                        <img src={selectedTenantVisit.tenant.avatarUrl} alt={selectedTenantVisit.tenant.name} className="h-full w-full object-cover" />
                      ) : (
                        <User className="h-7 w-7 text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="truncate text-xl">{selectedTenantVisit.tenant.name}</DialogTitle>
                      <DialogDescription className="mt-1">
                        Tenant profile for {selectedTenantVisit.property?.title || 'this property'}
                      </DialogDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setSelectedTenantVisit(null)} className="shrink-0">
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </DialogHeader>

              {profileLoading ? (
                <div className="space-y-4 py-2">
                  <Skeleton variant="text" className="h-5 w-40" />
                  <div className="grid grid-cols-2 gap-3">
                    {[1, 2, 3, 4].map((item) => <Skeleton key={item} variant="rectangular" className="h-16 rounded-md" />)}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 py-2">
                  <section>
                    <h3 className="mb-3 text-sm font-semibold">About the tenant</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {selectedTenantVisit.tenant.tenantInfo?.occupation && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Occupation</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.occupation}</p></div>
                      )}
                      {selectedTenantVisit.tenant.tenantInfo?.householdSize !== undefined && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Household</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.householdSize} person(s)</p></div>
                      )}
                      {(selectedTenantVisit.tenant.tenantInfo?.budgetMin !== undefined || selectedTenantVisit.tenant.tenantInfo?.budgetMax !== undefined) && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Monthly budget</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.budgetMin !== undefined ? formatCurrency(selectedTenantVisit.tenant.tenantInfo.budgetMin) : 'No minimum'} - {selectedTenantVisit.tenant.tenantInfo.budgetMax !== undefined ? formatCurrency(selectedTenantVisit.tenant.tenantInfo.budgetMax) : 'No maximum'}</p></div>
                      )}
                      {selectedTenantVisit.tenant.tenantInfo?.smokingStatus && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Smoking</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.smokingStatus.replaceAll('_', ' ').toLowerCase()} </p></div>
                      )}
                      {typeof selectedTenantVisit.tenant.tenantInfo?.hasPets === 'boolean' && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Pets</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.hasPets ? `Yes${selectedTenantVisit.tenant.tenantInfo.petType ? ` (${selectedTenantVisit.tenant.tenantInfo.petType})` : ''}` : 'No'}</p></div>
                      )}
                      {selectedTenantVisit.tenant.tenantInfo?.homeDistrict && (
                        <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Home district</p><p className="mt-1 font-medium">{selectedTenantVisit.tenant.tenantInfo.homeDistrict}</p></div>
                      )}
                    </div>
                    {selectedTenantVisit.tenant.tenantInfo?.bio && (
                      <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">{selectedTenantVisit.tenant.tenantInfo.bio}</p>
                    )}
                    {selectedTenantVisit.tenant.tenantInfo?.fullProfileShared === false && (
                      <p className="mt-3 text-xs text-muted-foreground">Additional profile fields are private until the tenant chooses to share them.</p>
                    )}
                  </section>

                  {selectedTenantVisit.tenant.tenantInfo?.fullProfileShared && (
                    <section>
                      <h3 className="mb-3 text-sm font-semibold">Shared household details</h3>
                      <div className="grid gap-2 rounded-md border border-border p-3 text-sm sm:grid-cols-2">
                        {selectedTenantVisit.tenant.tenantInfo.maritalStatus && <p><span className="font-medium">Marital status:</span> {selectedTenantVisit.tenant.tenantInfo.maritalStatus}</p>}
                        {typeof selectedTenantVisit.tenant.tenantInfo.hasChildren === 'boolean' && <p><span className="font-medium">Children:</span> {selectedTenantVisit.tenant.tenantInfo.hasChildren ? `Yes (${selectedTenantVisit.tenant.tenantInfo.childrenCount || 0})` : 'No'}</p>}
                        {selectedTenantVisit.tenant.tenantInfo.returnTimePreference && <p><span className="font-medium">Typical return:</span> {selectedTenantVisit.tenant.tenantInfo.returnTimePreference}</p>}
                        {selectedTenantVisit.tenant.tenantInfo.gender && <p><span className="font-medium">Gender:</span> {selectedTenantVisit.tenant.tenantInfo.gender}</p>}
                        {selectedTenantVisit.tenant.tenantInfo.religion && <p><span className="font-medium">Religion:</span> {selectedTenantVisit.tenant.tenantInfo.religion}</p>}
                        {selectedTenantVisit.tenant.tenantInfo.nationality && <p><span className="font-medium">Nationality:</span> {selectedTenantVisit.tenant.tenantInfo.nationality}</p>}
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="mb-3 text-sm font-semibold">Visit request</h3>
                    <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-3">
                      <div><p className="text-xs text-muted-foreground">Date</p><p className="mt-1 font-medium">{formatDate(selectedTenantVisit.requestedDate)}</p></div>
                      <div><p className="text-xs text-muted-foreground">Time</p><p className="mt-1 font-medium">{selectedTenantVisit.requestedTime}</p></div>
                      <div><p className="text-xs text-muted-foreground">Type</p><p className="mt-1 font-medium">{selectedTenantVisit.visitType === 'IN_PERSON' ? 'In person' : 'Video call'}</p></div>
                    </div>
                    {selectedTenantVisit.message && <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm"><span className="font-medium">Tenant note:</span> {selectedTenantVisit.message}</p>}
                  </section>

                  <section>
                    <h3 className="mb-3 text-sm font-semibold">Contact</h3>
                    <div className="rounded-md border border-border p-3">
                      <UserContactDisplay
                        user={{ email: selectedTenantVisit.tenant.email || '', phone: selectedTenantVisit.tenant.phone, emailVisibility: selectedTenantVisit.tenant.emailVisibility, phoneVisibility: selectedTenantVisit.tenant.phoneVisibility }}
                        showContactButton={selectedTenantVisit.status === 'accepted'}
                        onContactViaPlatform={() => openChat(selectedTenantVisit.tenant!.id, selectedTenantVisit.propertyId)}
                      />
                    </div>
                  </section>

                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Documents</h3>
                      <Badge variant="outline">{selectedTenantVisit.tenant.documents?.length || 0} files</Badge>
                    </div>
                    {selectedTenantVisit.tenant.documents && selectedTenantVisit.tenant.documents.length > 0 ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedTenantVisit.tenant.documents.map((doc: any) => {
                          const isImage = doc.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(doc.fileName || '');
                          const isPdf = doc.mimeType === 'application/pdf' || /\.pdf$/i.test(doc.fileName || '');
                          return (
                            <div key={doc.id} className="overflow-hidden rounded-md border border-border">
                              {isImage && <button type="button" className="block h-32 w-full bg-muted" onClick={() => setPreviewDocument(doc)} aria-label={`Preview ${doc.fileName}`}><img src={doc.fileUrl} alt={doc.fileName} className="h-full w-full object-cover" /></button>}
                              <div className="flex items-center gap-3 p-3">
                                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{doc.fileName}</p><p className="text-xs text-muted-foreground">{formatFileSize(doc.fileSize)}</p></div>
                                {(isImage || isPdf) && <Button variant="ghost" size="icon" onClick={() => setPreviewDocument(doc)} aria-label="Preview document"><Eye className="h-4 w-4" /></Button>}
                                <Button variant="ghost" size="icon" asChild aria-label="Open document"><a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No documents uploaded</div>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Document Preview */}
      <Dialog open={!!previewDocument} onOpenChange={(open) => { if (!open) setPreviewDocument(null); }}>
        <DialogContent className="max-h-[90vh] max-w-4xl">
          <DialogHeader><DialogTitle>{previewDocument?.fileName || 'Document preview'}</DialogTitle></DialogHeader>
          {previewDocument && (/\.(png|jpe?g|webp)$/i.test(previewDocument.fileName || '') || previewDocument.mimeType?.startsWith('image/')) && (
            <img src={previewDocument.fileUrl} alt={previewDocument.fileName} className="max-h-[70vh] w-full rounded-md object-contain" />
          )}
          {previewDocument && (previewDocument.mimeType === 'application/pdf' || /\.pdf$/i.test(previewDocument.fileName || '')) && (
            <iframe src={previewDocument.fileUrl} title={previewDocument.fileName} className="h-[70vh] w-full rounded-md border border-border" />
          )}
        </DialogContent>
      </Dialog>

      {/* Decline Confirmation Dialog */}
      <Dialog open={declineDialogOpen} onOpenChange={setDeclineDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline Visit Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to decline this visit request? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeclineDialogOpen(false)}
              disabled={isProcessing}
            >
              Keep Request
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDecline}
              disabled={isProcessing}
            >
              {isProcessing ? 'Declining...' : 'Decline Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Video Call Dialog */}
      {selectedVisitId && (
        <VideoCallDialog
          open={videoCallDialogOpen}
          onOpenChange={setVideoCallDialogOpen}
          visitId={selectedVisitId}
          propertyTitle={visitDetails.find(v => v.id === selectedVisitId)?.property?.title}
        />
      )}

      {/* OTP Verification Dialog */}
      {selectedVisit && (
        <OtpVerificationDialog
          open={otpDialogOpen}
          onOpenChange={setOtpDialogOpen}
          visitId={selectedVisit.id}
          propertyTitle={selectedVisit.property?.title}
          userRole="landlord"
          tenantName={selectedVisit.tenant?.name || selectedVisit.tenantName}
          visitDate={formatDate(selectedVisit.requestedDate)}
          visitTime={selectedVisit.requestedTime}
          initialTenantOtp={selectedVisit.tenantOtp}
          landlordOtpVerified={!!selectedVisit.landlordOtpVerifiedAt}
          tenantOtpVerified={!!selectedVisit.tenantOtpVerifiedAt}
          isCompleted={selectedVisit.status?.toLowerCase() === 'completed' || !!selectedVisit.visitVerifiedAt}
          onSuccess={() => {
            loadVisits();
          }}
        />
      )}
    </>
  );
}

export default function LandlordVisitsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]">Loading...</div>}>
      <LandlordVisitsContent />
    </Suspense>
  );
}
