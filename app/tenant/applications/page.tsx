'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '@/components/ui/pagination';
import { FileText, MapPin, Calendar, DollarSign, Upload, X, MessageSquare, CreditCard, FileSignature, Pencil, CheckCircle2, Award, Sparkles, ExternalLink, LayoutList, LayoutGrid } from 'lucide-react';
import { PaymentDialog } from '@/components/features/payment/payment-dialog';
import { LeaseAgreementDialog } from '@/components/features/lease-agreement/lease-agreement-dialog';
import { EditApplicationDialog } from '@/components/features/edit-application-dialog';
import { ApplicationPipeline } from '@/components/features/tenant/application-pipeline';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useApplications } from '@/features/applications/application-service';
import { useToast } from '@/components/shared/toast';
import { apiClient } from '@/lib/api-client';
import { RentalApplication, Property } from '@/types';
import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { formatDate, formatCurrency } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from '@/i18n';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';

const TENANT_APP_PAGE_SIZES = [10, 20, 50] as const;

function TenantApplicationsContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const { cancelApplication } = useApplications(user?.id || '', 'tenant');
  const { showToast } = useToast();
  const { openChat } = useChatWidget();
  const t = useTranslations();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 10,
    allowedLimits: TENANT_APP_PAGE_SIZES,
  });

  const statusFilter = searchParams.get('status') || 'all';
  const searchQuery = searchParams.get('search') || '';

  const [applicationDetails, setApplicationDetails] = useState<Array<RentalApplication & { property?: Property & { landlord?: any } }>>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [appToCancel, setAppToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [leaseAgreementDialogOpen, setLeaseAgreementDialogOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [applicationToEdit, setApplicationToEdit] = useState<RentalApplication | null>(null);
  const [applicationToEditDetails, setApplicationToEditDetails] = useState<any>(null);
  const [viewMode, setViewMode] = useState<'table' | 'pipeline'>('table');

  const loadApplications = useCallback(async () => {
    if (!user?.id) return;
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiClient.applications.getMyApplications(
        {
          page,
          limit,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery || undefined,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;
      setApplicationDetails(res.data as any);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
      });
      setHasLoadedOnce(true);
    } catch (err: any) {
      if (err?.name === 'AbortError' || !req.isCurrent()) return;
      setFetchError(err instanceof Error ? err.message : t.common.toasts.failedToLoad);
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
      loadApplications();
    }
  }, [user?.id, loadApplications]);

  const handleCancelClick = (applicationId: string) => {
    setAppToCancel(applicationId);
    setCancelDialogOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!appToCancel) return;

    setIsCancelling(true);
    try {
      await cancelApplication(appToCancel);
      showToast('success', t.common.tenant.applicationCancelled);
      await loadApplications();
    } catch (error) {
      showToast('error', t.common.tenant.failedToCancel);
    } finally {
      setIsCancelling(false);
      setCancelDialogOpen(false);
      setAppToCancel(null);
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
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Rental terms</th>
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
          <DashboardPageHeader
            title={t.common.tenant.myApplications}
            description={t.common.tenant.myApplicationsSubtitle}
            eyebrow="Tenant workspace"
          />

          <DashboardListToolbar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder={t.common.tenant.searchApplications}
            onRefresh={loadApplications}
            isRefreshing={isLoading}
            actions={
              <Button
                variant="outline"
                size="icon"
                onClick={() => setViewMode(viewMode === 'table' ? 'pipeline' : 'table')}
                title={viewMode === 'table' ? 'Pipeline view' : 'Table view'}
              >
                {viewMode === 'table' ? <LayoutGrid className="h-4 w-4" /> : <LayoutList className="h-4 w-4" />}
              </Button>
            }
            filters={[
              ['all', t.common.tenant.statusAll],
              ['submitted', t.common.tenant.statusSubmitted],
              ['under_review', t.common.tenant.statusUnderReview],
              ['shortlisted', t.common.tenant.statusShortlisted],
              ['selected', t.common.tenant.statusSelected],
              ['rejected', t.common.tenant.statusRejected],
              ['withdrawn', t.common.tenant.statusWithdrawn],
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
            {isLoading ? t.common.applications.updating : `${pagination.total} ${t.common.applications.applicationsCount}`}
          </div>

        {fetchError ? (
          <DashboardFetchError
            message={fetchError}
            onRetry={loadApplications}
            isRetrying={isLoading}
          />
        ) : applicationDetails.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-12 text-center rounded-xl shadow-sm">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2 leading-tight">
              {searchQuery || statusFilter !== 'all' ? t.common.tenant.noMatchingApplications : t.common.tenant.noApplicationsYet}
            </h2>
            <p className="text-muted-foreground mb-6 leading-relaxed">
              {searchQuery || statusFilter !== 'all'
                ? t.common.tenant.tryAdjustingFilter
                : t.common.tenant.browsePropertiesToApply}
            </p>
            {searchQuery || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  updateQueryParams({ search: undefined, status: undefined, page: 1 });
                }}
              >
                {t.common.landlord.clearFilters}
              </Button>
            ) : (
              <Button asChild>
                <Link href="/properties">{t.common.tenant.browseProperties}</Link>
              </Button>
            )}
          </div>
        ) : (
          <>
          {viewMode === 'pipeline' ? (
            <ApplicationPipeline
              applications={applicationDetails}
              onMessageLandlord={openChat}
              onDocs={() => window.open('/tenant/profile-documents', '_blank')}
              onEdit={(app) => { setApplicationToEdit(app); setApplicationToEditDetails(applicationDetails.find(a => a.id === app.id) || null); setEditDialogOpen(true); }}
              onWithdraw={handleCancelClick}
              onLease={(app) => { setSelectedApplication(app); setLeaseAgreementDialogOpen(true); }}
              onDeposit={(app) => { setSelectedApplication(app); setPaymentDialogOpen(true); }}
              onViewProperty={(propertyId) => window.open(`/property-detail?id=${propertyId}`, '_blank')}
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Property</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3">Rental terms</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {applicationDetails.map((app) => (
                      <tr key={app.id} className="hover:bg-muted/20">
                        <td className="max-w-[210px] px-4 py-4">
                          <Link href={`/property-detail?id=${app.propertyId}`}>
                            <p className="truncate font-semibold">{app.property?.title || 'Rental Property'}</p>
                            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{app.property?.area || 'Area not specified'}</p>
                          </Link>
                          {app.verifiedVisitId && <Badge variant="outline" className="mt-2 border-success/30 bg-success/10 text-success"><CheckCircle2 className="mr-1 h-3 w-3" />Verified visitor</Badge>}
                        </td>
                        <td className="px-4 py-4 text-muted-foreground">{app.createdAt ? new Date(app.createdAt).toLocaleDateString() : '-'}</td>
                        <td className="px-4 py-4">
                          <p className="font-medium">{formatCurrency(app.property?.rent || 0)} / mo</p>
                          {app.proposedRent && <p className="mt-1 text-xs text-primary">Proposed {formatCurrency(app.proposedRent)}</p>}
                          {app.moveInDate && <p className="mt-1 text-xs text-muted-foreground">Move-in {new Date(app.moveInDate).toLocaleDateString()}</p>}
                        </td>
                        <td className="px-4 py-4"><Badge variant={getStatusBadgeVariant(app.status)}>{app.status?.replace('_', ' ')}</Badge></td>
                        <td className="px-4 py-4">
                          <div className="flex justify-end gap-1.5">
                            {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review' || app.status?.toLowerCase() === 'shortlisted') && app.property?.landlord && (
                              <Button variant="ghost" size="icon" onClick={() => openChat(app.property!.landlord!.id, app.propertyId)} aria-label="Message landlord">
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                            )}
                            {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review') && (
                              <Button variant="outline" size="sm" asChild>
                                <Link href="/tenant/profile-documents"><Upload className="mr-1 h-3.5 w-3.5" />Docs</Link>
                              </Button>
                            )}
                            {app.status?.toLowerCase() === 'submitted' && (
                              <Button variant="outline" size="sm" onClick={() => { setApplicationToEdit(app); setApplicationToEditDetails(applicationDetails.find(a => a.id === app.id) || null); setEditDialogOpen(true); }}>
                                <Pencil className="mr-1 h-3.5 w-3.5" />Edit
                              </Button>
                            )}
                            {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review' || app.status?.toLowerCase() === 'shortlisted') && (
                              <Button variant="ghost" size="sm" onClick={() => handleCancelClick(app.id)} disabled={isCancelling}>
                                <X className="mr-1 h-3.5 w-3.5" />Withdraw
                              </Button>
                            )}
                            {app.status?.toLowerCase() === 'selected' && (
                              <>
                                <Button size="sm" onClick={() => { setSelectedApplication(app); setLeaseAgreementDialogOpen(true); }}>
                                  <FileSignature className="mr-1 h-3.5 w-3.5" />Lease
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => { setSelectedApplication(app); setPaymentDialogOpen(true); }}>
                                  <CreditCard className="mr-1 h-3.5 w-3.5" />Deposit
                                </Button>
                              </>
                            )}
                            <Button variant="ghost" size="icon" asChild aria-label="View property">
                              <Link href={`/property-detail?id=${app.propertyId}`}>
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
            pageSizeOptions={[...TENANT_APP_PAGE_SIZES]}
            itemLabel="applications"
            isLoading={isLoading}
            scrollTargetRef={resultsTopRef}
            ariaLabel="Tenant applications pagination"
          />
          </>
        )}
      </div>

      {/* Edit Application Dialog */}
      <EditApplicationDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        application={applicationToEdit}
        propertyRent={applicationToEditDetails?.property?.rent || 0}
        propertyTitle={applicationToEditDetails?.property?.title}
        onSuccess={() => {
          loadApplications();
        }}
      />

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Application</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this rental application? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={isCancelling}
            >
              Keep Application
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
            >
              {isCancelling ? 'Cancelling...' : 'Cancel Application'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      {selectedApplication && (
        <PaymentDialog
          open={paymentDialogOpen}
          onOpenChange={setPaymentDialogOpen}
          applicationId={selectedApplication.id}
          propertyTitle={selectedApplication.property?.title}
          rentAmount={selectedApplication.property?.rent || 0}
          depositAmount={selectedApplication.property?.deposit || 0}
          userRole="tenant"
          onSuccess={() => {
            loadApplications();
          }}
        />
      )}

      {/* Lease Agreement Dialog */}
      {selectedApplication && (
        <LeaseAgreementDialog
          open={leaseAgreementDialogOpen}
          onOpenChange={setLeaseAgreementDialogOpen}
          applicationId={selectedApplication.id}
          propertyTitle={selectedApplication.property?.title}
          rentAmount={selectedApplication.property?.rent || 0}
          depositAmount={selectedApplication.property?.deposit || 0}
          tenantName={user?.name || ''}
          landlordName={selectedApplication.property?.landlord?.fullName || selectedApplication.property?.landlord?.name || ''}
          userRole="tenant"
          onSuccess={() => {
            loadApplications();
          }}
        />
      )}
    </>
  );
}

export default function TenantApplicationsPage() {
  return (
    <Suspense fallback={
      <div>
        <Skeleton variant="text" className="h-9 w-48 mb-6" />
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Rental terms</th>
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
      <TenantApplicationsContent />
    </Suspense>
  );
}
