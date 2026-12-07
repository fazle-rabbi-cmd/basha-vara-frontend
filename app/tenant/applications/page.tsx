'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { FileText, MapPin, Calendar, DollarSign, ImageOff, Upload, X, MessageSquare, CreditCard, FileSignature, Pencil, CheckCircle2, Award, Sparkles, Search, AlertCircle } from 'lucide-react';
import { ApplicationPipelineStepper } from '@/components/features/application-pipeline-stepper';
import { PaymentDialog } from '@/components/features/payment/payment-dialog';
import { LeaseAgreementDialog } from '@/components/features/lease-agreement/lease-agreement-dialog';
import { EditApplicationDialog } from '@/components/features/edit-application-dialog';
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
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [leaseAgreementDialogOpen, setLeaseAgreementDialogOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [applicationToEdit, setApplicationToEdit] = useState<RentalApplication | null>(null);
  const [applicationToEditDetails, setApplicationToEditDetails] = useState<any>(null);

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

  const handleImageError = (appId: string) => {
    setImageErrors(prev => new Set([...prev, appId]));
  };

  if (isLoading && !hasLoadedOnce) {
    return (
      <div>
          <div className="mb-8">
            <Skeleton variant="text" className="h-9 w-48 mb-2" />
            <Skeleton variant="text" className="h-5 w-32" />
          </div>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="flex gap-4">
                    <Skeleton variant="rectangular" className="h-16 w-16 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton variant="text" className="h-5 w-3/4" />
                      <Skeleton variant="text" className="h-4 w-1/2" />
                      <div className="flex gap-4">
                        <Skeleton variant="text" className="h-4 w-24" />
                        <Skeleton variant="text" className="h-4 w-24" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
    );
  }

  return (
    <>
        <div>
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground mb-2">{t.common.tenant.myApplications}</h1>
            <p className="text-muted-foreground">
              {t.common.tenant.myApplicationsSubtitle}
            </p>
          </div>

          <div ref={resultsTopRef} className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.common.tenant.searchApplications}
                aria-label={t.common.tenant.searchMyApplications}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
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
                  size="sm"
                  variant={statusFilter === value ? 'default' : 'outline'}
                  onClick={() => updateQueryParams({ status: value === 'all' ? undefined : value, page: 1 })}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

        {fetchError ? (
          <Card className="border-destructive/30">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-10 w-10 text-destructive mx-auto mb-3" />
              <p className="font-medium text-foreground mb-3">{fetchError}</p>
              <Button variant="outline" size="sm" onClick={loadApplications}>
                {t.common.landlord.tryAgain}
              </Button>
            </CardContent>
          </Card>
        ) : applicationDetails.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">
                {searchQuery || statusFilter !== 'all' ? t.common.tenant.noMatchingApplications : t.common.tenant.noApplicationsYet}
              </h2>
              <p className="text-muted-foreground mb-6">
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
            </CardContent>
          </Card>
        ) : (
          <>
          <div className="space-y-4">
            {applicationDetails.map((app) => (
              <Card key={app.id}>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-start gap-4">
                        <div className="h-16 w-16 bg-muted rounded-lg overflow-hidden flex-shrink-0">
                          {!imageErrors.has(app.id) && app.property?.photos[0]?.url ? (
                            <img
                              src={app.property.photos[0].url}
                              alt={app.property?.title}
                              className="w-full h-full object-cover"
                              onError={() => handleImageError(app.id)}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageOff className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="font-semibold text-foreground text-base truncate">
                              {app.property?.title}
                            </h3>
                            {app.verifiedVisitId && (
                              <Badge variant="outline" className="text-xs bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-300 gap-1">
                                <CheckCircle2 className="h-3 w-3 text-green-600" />
                                {t.common.tenant.verifiedVisitor}
                              </Badge>
                            )}
                            <Badge
                              variant={getStatusBadgeVariant(app.status)}
                              className="text-xs shrink-0 capitalize"
                            >
                              {app.status.replace('_', ' ')}
                            </Badge>
                          </div>

                          <div className="flex items-center text-sm text-muted-foreground mb-2">
                            <MapPin className="h-4 w-4 mr-1 shrink-0" />
                            <span className="truncate">{app.property?.area}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs mb-3">
                            <div className="font-medium text-foreground">
                              {formatCurrency(app.property?.rent || 0)}{t.common.landlord.perMonth}
                            </div>
                            {app.proposedRent && app.proposedRent !== app.property?.rent && (
                              <div className="text-primary font-medium">
                                {t.common.tenant.proposed}: {formatCurrency(app.proposedRent)}{t.common.landlord.perMo}
                              </div>
                            )}
                            {app.moveInDate && (
                              <div className="flex items-center text-muted-foreground">
                                <Calendar className="h-3.5 w-3.5 mr-1" />
                                {t.common.tenant.moveIn}: {formatDate(app.moveInDate)}
                              </div>
                            )}
                          </div>

                          {/* Visual Application Stepper */}
                          <ApplicationPipelineStepper status={app.status} className="my-3 max-w-xl" />

                          {/* Contextual Pipeline Highlights */}
                          {app.status?.toLowerCase() === 'shortlisted' && (
                            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2 my-2">
                              <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                              <span>
                                <strong>{t.common.tenant.statusShortlisted}!</strong> {t.common.tenant.shortlistedMessage}
                              </span>
                            </div>
                          )}

                          {app.status?.toLowerCase() === 'selected' && (
                            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-xs text-green-800 dark:text-green-200 flex items-center justify-between gap-3 my-2">
                              <div className="flex items-center gap-2">
                                <Award className="h-4 w-4 text-green-600 shrink-0" />
                                <span>
                                  <strong>{t.common.tenant.selectedMessage.split('!')[0]}!</strong> {t.common.tenant.selectedMessage.split('!')[1]?.trim() || ''}
                                </span>
                              </div>
                            </div>
                          )}

                          {app.coverNote && (
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-2 bg-muted/40 p-2 rounded-md">
                              <span className="font-medium text-foreground">{t.common.tenant.coverNote}:</span> {app.coverNote}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review' || app.status?.toLowerCase() === 'shortlisted') && app.property?.landlord && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openChat(app.property!.landlord!.id, app.propertyId)}
                          className="h-8 px-3 text-xs"
                        >
                          <MessageSquare className="h-3.5 w-3.5 mr-1" />
                          {t.common.tenant.message}
                        </Button>
                      )}
                      {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review') && (
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="h-8 px-3 text-xs"
                        >
                          <Link href="/tenant/profile-documents">
                            <Upload className="h-3.5 w-3.5 mr-1" />
                            {t.common.tenant.manageDocs}
                          </Link>
                        </Button>
                      )}
                      {app.status?.toLowerCase() === 'submitted' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setApplicationToEdit(app);
                            setApplicationToEditDetails(applicationDetails.find(a => a.id === app.id) || null);
                            setEditDialogOpen(true);
                          }}
                          className="h-8 px-3 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          {t.common.tenant.edit}
                        </Button>
                      )}
                      {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review' || app.status?.toLowerCase() === 'shortlisted') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCancelClick(app.id)}
                          disabled={isCancelling}
                          className="h-8 px-3 text-xs"
                        >
                          {t.common.tenant.withdraw}
                        </Button>
                      )}
                      {app.status?.toLowerCase() === 'selected' && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedApplication(app);
                              setLeaseAgreementDialogOpen(true);
                            }}
                            className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                          >
                            <FileSignature className="h-3.5 w-3.5 mr-1" />
                            {t.common.tenant.reviewLease}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedApplication(app);
                              setPaymentDialogOpen(true);
                            }}
                            className="h-8 px-3 text-xs"
                          >
                            <CreditCard className="h-3.5 w-3.5 mr-1" />
                            {t.common.tenant.escrowDeposit}
                          </Button>
                        </>
                      )}
                      <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs">
                        <Link href={`/property-detail?id=${app.propertyId}`}>Property</Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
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
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-24 w-full" /></CardContent></Card>
          ))}
        </div>
      </div>
    }>
      <TenantApplicationsContent />
    </Suspense>
  );
}
