'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '@/components/ui/pagination';
import { Calendar, Clock, MapPin, X, MessageSquare, Video, Lock, Shield, Pencil, Users, CheckCircle2, Sparkles, ExternalLink, LayoutList, LayoutGrid } from 'lucide-react';
import { VideoCallDialog } from '@/components/features/video-call/video-call-dialog';
import { TokenHoldDialog } from '@/components/features/visit/token-hold-dialog';
import { OtpVerificationDialog } from '@/components/features/visit/otp-verification-dialog';
import { ApplicationDialog } from '@/components/features/application-dialog';
import { EditVisitDialog } from '@/components/features/edit-visit-dialog';
import { VisitTimeline } from '@/components/features/tenant/visit-timeline';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useVisits } from '@/features/visits/visit-service';
import { useToast } from '@/components/shared/toast';
import { apiClient } from '@/lib/api-client';
import { VisitRequest, Property } from '@/types';
import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { formatDate } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useSearchParams } from 'next/navigation';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';

const TENANT_VISIT_PAGE_SIZES = [10, 20, 50] as const;

function TenantVisitsContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const { cancelVisit } = useVisits(user?.id || '', 'tenant');
  const { showToast } = useToast();
  const { openChat } = useChatWidget();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 10,
    allowedLimits: TENANT_VISIT_PAGE_SIZES,
  });

  const statusFilter = searchParams.get('status') || 'all';
  const searchQuery = searchParams.get('search') || '';

  const [visitDetails, setVisitDetails] = useState<Array<VisitRequest & { property?: Property & { landlord?: { id: string; fullName?: string } } }>>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [visitToCancel, setVisitToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [videoCallDialogOpen, setVideoCallDialogOpen] = useState(false);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [tokenHoldDialogOpen, setTokenHoldDialogOpen] = useState(false);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [visitToEdit, setVisitToEdit] = useState<VisitRequest | null>(null);
  const [visitToEditDetails, setVisitToEditDetails] = useState<any>(null);
  const [applicationDialogOpen, setApplicationDialogOpen] = useState(false);
  const [applicationVisit, setApplicationVisit] = useState<any>(null);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');

  const handleApplyWithVisit = (visit: any) => {
    setApplicationVisit(visit);
    setApplicationDialogOpen(true);
  };

  const loadVisits = useCallback(async () => {
    if (!user?.id) return;
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiClient.visits.getMyVisits(
        {
          page,
          limit,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery || undefined,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;
      setVisitDetails(res.data as any);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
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
  }, [user?.id, beginRequest, page, limit, statusFilter, searchQuery]);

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
      loadVisits();
    }
  }, [user?.id, loadVisits]);

  const handleCancelClick = (visitId: string) => {
    setVisitToCancel(visitId);
    setCancelDialogOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!visitToCancel) return;

    setIsCancelling(true);
    try {
      await cancelVisit(visitToCancel);
      showToast('success', 'Visit request cancelled successfully');
      await loadVisits();
    } catch {
      showToast('error', 'Failed to cancel visit request');
    } finally {
      setIsCancelling(false);
      setCancelDialogOpen(false);
      setVisitToCancel(null);
    }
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
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Property</th>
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
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground mb-2">My Visit Requests</h1>
            <p className="text-muted-foreground">
              Track your property visits and scheduled appointments
            </p>
          </div>

          <DashboardListToolbar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Search by property or area..."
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
          <div className="rounded-lg border border-border bg-card p-12 text-center rounded-xl shadow-sm">
            <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2 leading-tight">
              {searchQuery || statusFilter !== 'all' ? 'No matching visit requests found' : 'No visit requests yet'}
            </h2>
            <p className="text-muted-foreground mb-6 leading-relaxed">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search or filter status'
                : 'Browse properties and request visits to see them in person'}
            </p>
            {searchQuery || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  updateQueryParams({ search: undefined, status: undefined, page: 1 });
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button asChild>
                <Link href="/properties">Browse Properties</Link>
              </Button>
            )}
          </div>
        ) : (
          <>
          {viewMode === 'timeline' ? (
            <VisitTimeline
              visits={visitDetails}
              onMessageLandlord={openChat}
              onVideoCall={(visitId) => { setSelectedVisitId(visitId); setVideoCallDialogOpen(true); }}
              onTokenHold={(visit) => { setSelectedVisit(visit); setTokenHoldDialogOpen(true); }}
              onCheckIn={(visit) => { setSelectedVisit(visit); setOtpDialogOpen(true); }}
              onEdit={(visit) => { setVisitToEdit(visit); setVisitToEditDetails(visitDetails.find(v => v.id === visit.id) || null); setEditDialogOpen(true); }}
              onCancel={handleCancelClick}
              onApply={handleApplyWithVisit}
              onViewProperty={(propertyId) => window.open(`/property-detail?id=${propertyId}`, '_blank')}
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Property</th>
                      <th className="px-4 py-3">Schedule</th>
                      <th className="px-4 py-3">Visit</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visitDetails.map((visit) => (
                      <tr key={visit.id} className="hover:bg-muted/20">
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
                            {(visit.status?.toLowerCase() === 'completed' || visit.visitVerifiedAt) && (
                              <Button variant="default" size="sm" onClick={() => handleApplyWithVisit(visit)} className="bg-success hover:bg-success/90 text-white">
                                <Sparkles className="mr-1 h-3.5 w-3.5" /> Apply
                              </Button>
                            )}
                            {visit.property?.landlord && (
                              <Button variant="ghost" size="icon" onClick={() => openChat(visit.property.landlord.id, visit.propertyId)} aria-label={`Message landlord`}>
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                            )}
                            {visit.status?.toLowerCase() === 'accepted' && visit.visitType === 'VIDEO_CALL' && (
                              <Button variant="ghost" size="sm" onClick={() => { setSelectedVisitId(visit.id); setVideoCallDialogOpen(true); }}>
                                <Video className="mr-1 h-3.5 w-3.5" /> Call
                              </Button>
                            )}
                            {visit.status?.toLowerCase() === 'accepted' && !visit.tokenHoldAmount && (
                              <Button variant="outline" size="sm" onClick={() => { setSelectedVisit(visit); setTokenHoldDialogOpen(true); }}>
                                <Lock className="mr-1 h-3.5 w-3.5" /> Token
                              </Button>
                            )}
                            {visit.status?.toLowerCase() === 'accepted' && !visit.visitVerifiedAt && (
                              <Button variant="default" size="sm" onClick={() => { setSelectedVisit(visit); setOtpDialogOpen(true); }}>
                                <Shield className="mr-1 h-3.5 w-3.5" /> Check-in
                              </Button>
                            )}
                            {visit.status?.toLowerCase() === 'pending' && (
                              <Button variant="outline" size="sm" onClick={() => { setVisitToEdit(visit); setVisitToEditDetails(visitDetails.find(v => v.id === visit.id) || null); setEditDialogOpen(true); }}>
                                <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                              </Button>
                            )}
                            {(visit.status?.toLowerCase() === 'pending' || visit.status?.toLowerCase() === 'accepted') && (
                              <Button variant="ghost" size="sm" onClick={() => handleCancelClick(visit.id)}>
                                <X className="mr-1 h-3.5 w-3.5" /> Cancel
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" asChild aria-label="View property">
                              <Link href={`/property-detail?id=${visit.propertyId}`}>
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <Pagination
            page={pagination.page || page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={limit}
            onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
            pageSizeOptions={[...TENANT_VISIT_PAGE_SIZES]}
            itemLabel="visit requests"
            isLoading={isLoading}
            scrollTargetRef={resultsTopRef}
            ariaLabel="Tenant visits pagination"
          />
          </>
        )}
      </div>

      {/* Edit Visit Dialog */}
      <EditVisitDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        visit={visitToEdit}
        propertyTitle={visitToEditDetails?.property?.title}
        onSuccess={() => {
          loadVisits();
        }}
      />

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Visit Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this visit request? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={isCancelling}
            >
              Keep Request
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
            >
              {isCancelling ? 'Cancelling...' : 'Cancel Request'}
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

      {/* Token Hold Dialog */}
      {selectedVisit && (
        <TokenHoldDialog
          open={tokenHoldDialogOpen}
          onOpenChange={setTokenHoldDialogOpen}
          visitId={selectedVisit.id}
          propertyTitle={selectedVisit.property?.title}
          amount={500}
          onSuccess={() => {
            loadVisits();
          }}
        />
      )}

      {/* OTP Verification Dialog */}
      {selectedVisit && (
        <OtpVerificationDialog
          open={otpDialogOpen}
          onOpenChange={setOtpDialogOpen}
          visitId={selectedVisit.id}
          propertyTitle={selectedVisit.property?.title}
          userRole="tenant"
          visitDate={formatDate(selectedVisit.requestedDate)}
          visitTime={selectedVisit.requestedTime}
          initialTenantOtp={selectedVisit.tenantOtp}
          landlordOtpVerified={!!selectedVisit.landlordOtpVerifiedAt}
          tenantOtpVerified={!!selectedVisit.tenantOtpVerifiedAt}
          isCompleted={selectedVisit.status?.toLowerCase() === 'completed' || !!selectedVisit.visitVerifiedAt}
          onSuccess={() => {
            loadVisits();
          }}
          onApply={() => {
            handleApplyWithVisit(selectedVisit);
          }}
        />
      )}

      {/* Application Dialog */}
      {applicationVisit && (
        <ApplicationDialog
          open={applicationDialogOpen}
          onOpenChange={setApplicationDialogOpen}
          propertyId={applicationVisit.propertyId}
          propertyTitle={applicationVisit.property?.title || 'Property'}
          propertyRent={applicationVisit.property?.rentAmount || applicationVisit.property?.rent || 0}
          verifiedVisitId={applicationVisit.id}
          onSuccess={() => {
            loadVisits();
          }}
        />
      )}
    </>
  );
}

export default function TenantVisitsPage() {
  return (
    <Suspense fallback={
      <div>
        <Skeleton variant="text" className="h-9 w-48 mb-6" />
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Property</th>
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
                    <td className="px-4 py-4"><Skeleton variant="text" className="h-5 w-20 ml-auto" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }>
      <TenantVisitsContent />
    </Suspense>
  );
}
