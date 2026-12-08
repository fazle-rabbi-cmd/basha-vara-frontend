'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { FileText, MapPin, DollarSign, Check, X, Star, ImageOff, Phone, Mail, User, Filter, FileText as FileIcon, Image as LucideImage, ChevronDown, ChevronUp, Search, MessageSquare, CreditCard, FileSignature, Shield, CheckCircle2, Eye, ExternalLink, AlertCircle } from 'lucide-react';
import { ApplicationPipelineStepper } from '@/components/features/application-pipeline-stepper';
import { UserContactDisplay } from '@/components/shared/user-contact-display';
import { PaymentDialog } from '@/components/features/payment/payment-dialog';
import { LeaseAgreementDialog } from '@/components/features/lease-agreement/lease-agreement-dialog';
import { PoliceVerificationDialog } from '@/components/features/police-verification/police-verification-dialog';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';
import { useApplications } from '@/features/applications/application-service';
import { useToast } from '@/components/shared/toast';
import { apiClient } from '@/lib/api-client';
import { RentalApplication, Property } from '@/types';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';

interface UserInfo {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

interface TenantInfo {
  id: string;
  name: string;
  avatarUrl?: string;
  email?: string;
  phone?: string;
  emailVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
  phoneVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
  documents?: any[];
  tenantInfo?: {
    occupation?: string;
    householdSize?: number;
    bio?: string;
    budgetMin?: string;
    budgetMax?: string;
    religion?: string;
    nationality?: string;
  };
}
import { useEffect, useState, useRef, useCallback, Suspense, Fragment } from 'react';
import { formatCurrency } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from '@/i18n';

const APPLICATION_PAGE_SIZES = [10, 25, 50] as const;

function LandlordApplicationsContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const propertyIdFilter = searchParams.get('propertyId');
  const { shortlistApplication, reviewApplication, acceptApplication, declineApplication } = useApplications(user?.id || '', 'landlord');
  const { showToast } = useToast();
  const { openChat } = useChatWidget();
  const t = useTranslations();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit: pageSize, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 25,
    allowedLimits: APPLICATION_PAGE_SIZES,
  });

  const statusFilter = (searchParams.get('status') || 'all') as
    | 'all'
    | 'submitted'
    | 'under_review'
    | 'shortlisted'
    | 'selected';
  const searchQuery = searchParams.get('search') || '';

  const [applicationDetails, setApplicationDetails] = useState<Array<RentalApplication & { property?: Property; tenant?: TenantInfo; tenantName?: string }>>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
  const [appToDecline, setAppToDecline] = useState<string | null>(null);
  const [processingAppId, setProcessingAppId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<string | null>(null);
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const [filterPropertyTitle, setFilterPropertyTitle] = useState<string | null>(null);
  const [expandedAppIds, setExpandedAppIds] = useState<Set<string>>(new Set());
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [leaseAgreementDialogOpen, setLeaseAgreementDialogOpen] = useState(false);
  const [policeVerificationDialogOpen, setPoliceVerificationDialogOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<any>(null);
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [selectedTenantApplication, setSelectedTenantApplication] = useState<(RentalApplication & { property?: Property; tenant?: TenantInfo }) | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<any>(null);

  const loadApplications = useCallback(async () => {
    if (!user?.id) return;
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);

    try {
      const result = await apiClient.applications.getLandlordApplications(
        {
          propertyId: propertyIdFilter || undefined,
          page,
          pageSize,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery || undefined,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;

      const mapped = (result.data || []).map((a: any) => ({
        ...a,
        property: a.property,
        tenant: a.tenantId
          ? {
              id: a.tenantId,
              name: a.tenantName || 'Applicant',
              email: a.tenantEmail,
              phone: a.tenantPhone,
              avatarUrl: a.tenantAvatarUrl,
              tenantInfo: a.tenantProfile
                ? {
                    occupation: a.tenantProfile.occupation || undefined,
                    householdSize: a.tenantProfile.householdSize || undefined,
                    bio: a.tenantProfile.bio || undefined,
                    budgetMin: a.tenantProfile.budgetMin != null ? String(a.tenantProfile.budgetMin) : undefined,
                    budgetMax: a.tenantProfile.budgetMax != null ? String(a.tenantProfile.budgetMax) : undefined,
                  }
                : a.tenantOccupation
                ? { occupation: a.tenantOccupation }
                : undefined,
            }
          : undefined,
      }));

      setApplicationDetails(mapped);
      setPagination({
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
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
  }, [user?.id, beginRequest, propertyIdFilter, page, pageSize, statusFilter, searchQuery]);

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
    if (user?.id) {
      loadApplications();
    }
  }, [user?.id, loadApplications]);

  const openTenantProfile = async (applicationId: string) => {
    const application = applicationDetails.find((item) => item.id === applicationId);
    if (!application?.tenant) return;
    setSelectedTenantApplication(application);
    setProfileLoading(true);
    try {
      const [publicProfile, tenantContact, documents] = await Promise.all([
        apiClient.users.getPublicProfile(application.tenantId).catch(() => null),
        apiClient.users.getById(application.tenantId).catch(() => null),
        apiClient.userDocuments.getUserDocuments(application.tenantId).catch(() => []),
      ]);
      const enriched = {
        ...application,
        tenant: {
          ...application.tenant,
          name: publicProfile?.fullName || tenantContact?.name || application.tenant.name,
          avatarUrl: publicProfile?.avatarUrl || tenantContact?.avatarUrl,
          email: tenantContact?.email,
          phone: tenantContact?.phone,
          emailVisibility: tenantContact?.emailVisibility,
          phoneVisibility: tenantContact?.phoneVisibility,
          documents,
        },
      };
      setSelectedTenantApplication(enriched);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleReview = async (applicationId: string) => {
    setProcessingAppId(applicationId);
    setProcessingAction('review');
    try {
      await reviewApplication(applicationId);
      showToast('success', t.common.applications.applicationMarkedUnderReview);
      await loadApplications();
    } catch (error) {
      showToast('error', t.common.applications.failedToUpdateStatus);
    } finally {
      setProcessingAppId(null);
      setProcessingAction(null);
    }
  };

  const handleShortlist = async (applicationId: string) => {
    setProcessingAppId(applicationId);
    setProcessingAction('shortlist');
    try {
      await shortlistApplication(applicationId);
      showToast('success', t.common.applications.applicationShortlisted);
      await loadApplications();
    } catch (error) {
      showToast('error', t.common.applications.failedToShortlist);
    } finally {
      setProcessingAppId(null);
      setProcessingAction(null);
    }
  };

  const handleAccept = async (applicationId: string) => {
    setProcessingAppId(applicationId);
    setProcessingAction('accept');
    try {
      await acceptApplication(applicationId);
      showToast('success', t.common.applications.applicationAccepted);
      await loadApplications();
    } catch (error) {
      showToast('error', t.common.applications.failedToAccept);
    } finally {
      setProcessingAppId(null);
      setProcessingAction(null);
    }
  };

  const handleDeclineClick = (applicationId: string) => {
    setAppToDecline(applicationId);
    setDeclineDialogOpen(true);
  };

  const handleConfirmDecline = async () => {
    if (!appToDecline) return;

    setProcessingAppId(appToDecline);
    setProcessingAction('decline');
    try {
      await declineApplication(appToDecline);
      showToast('success', t.common.applications.applicationDeclined);
      await loadApplications();
    } catch (error) {
      showToast('error', t.common.applications.failedToDecline);
    } finally {
      setProcessingAppId(null);
      setProcessingAction(null);
      setDeclineDialogOpen(false);
      setAppToDecline(null);
    }
  };

  const handleImageError = (appId: string) => {
    setImageErrors(prev => new Set([...prev, appId]));
  };

  const toggleExpandApp = (appId: string) => {
    setExpandedAppIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(appId)) {
        newSet.delete(appId);
      } else {
        newSet.add(appId);
      }
      return newSet;
    });
  };

  const handleDocumentClick = (document: any) => {
    if (document.mimeType === 'application/pdf') {
      window.open(document.fileUrl, '_blank');
    } else if (document.mimeType?.startsWith('image/')) {
      setPreviewImage(document.fileUrl);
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
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {filterPropertyTitle ? `${t.common.applications.rentalApplications}: ${filterPropertyTitle}` : t.common.applications.rentalApplications}
            </h1>
            <p className="text-muted-foreground">
              {filterPropertyTitle
                ? t.common.applications.applicationsForProperty
                : t.common.applications.reviewApplications}
            </p>
            {filterPropertyTitle && (
              <Button variant="ghost" size="sm" asChild className="mt-2">
                <Link href="/landlord/applications">{t.common.applications.viewAllApplications}</Link>
              </Button>
            )}
          </div>

          <div className="mb-4 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={t.common.applications.searchApplicant} aria-label="Search applications" className="pl-9" />
              </div>
              <div className="text-sm text-muted-foreground" aria-live="polite">
                {isLoading ? t.common.applications.updating : `${pagination.total} ${t.common.applications.applicationsCount}`}
              </div>
            </div>
          </div>

          {/* Status Filter */}
          <div ref={resultsTopRef} className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground mr-2">{t.common.applications.filter}:</span>
            <Button
              variant={statusFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ status: undefined, page: 1 })}
            >
              {t.common.landlord.statusAll}
            </Button>
            <Button
              variant={statusFilter === 'submitted' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ status: 'submitted', page: 1 })}
            >
              {t.common.tenant.statusSubmitted}
            </Button>
            <Button
              variant={statusFilter === 'under_review' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ status: 'under_review', page: 1 })}
            >
              {t.common.tenant.statusUnderReview}
            </Button>
            <Button
              variant={statusFilter === 'shortlisted' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ status: 'shortlisted', page: 1 })}
            >
              <Star className="h-3 w-3 mr-1" />
              {t.common.applications.shortlistedWithStar}
            </Button>
            <Button
              variant={statusFilter === 'selected' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ status: 'selected', page: 1 })}
            >
              {t.common.tenant.statusSelected}
            </Button>
          </div>

        {fetchError ? (
          <Card className="border-destructive/30">
            <CardContent className="p-8 text-center">
              <AlertCircle className="mx-auto mb-3 h-10 w-10 text-destructive" />
              <p className="mb-3 font-medium text-foreground">{fetchError}</p>
              <Button variant="outline" size="sm" onClick={loadApplications}>
                {t.common.landlord.tryAgain}
              </Button>
            </CardContent>
          </Card>
        ) : applicationDetails.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">{t.common.applications.noApplicationsYet}</h2>
              <p className="text-muted-foreground mb-6">
                {t.common.applications.applicationsWillAppear}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
          {false && (
          <div className="space-y-2">
            {applicationDetails.map((app) => (
              <Card key={app.id} className="hover:bg-muted/50 transition-colors">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="h-12 w-12 bg-muted rounded-md overflow-hidden flex-shrink-0">
                        {!imageErrors.has(app.id) && app.property?.photos[0]?.url ? (
                          <img
                            src={app.property.photos[0].url}
                            alt={app.property?.title}
                            className="w-full h-full object-cover"
                            onError={() => handleImageError(app.id)}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ImageOff className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="font-semibold text-foreground text-sm truncate">
                            {app.property?.title}
                          </h3>
                          {app.verifiedVisitId && (
                            <Badge variant="outline" className="text-[11px] bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-300 gap-1 font-semibold">
                              <CheckCircle2 className="h-3 w-3 text-green-600" />
                              {t.common.applications.verifiedVisitorCheck}
                            </Badge>
                          )}
                          <Badge
                            variant={getStatusBadgeVariant(app.status)}
                            className="text-xs shrink-0 capitalize"
                          >
                            {app.status?.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-1">
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            <span className="truncate">{app.property?.area}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span>{formatCurrency(app.property?.rent || 0)}/mo</span>
                          </div>
                          {app.proposedRent && (
                            <div className="flex items-center gap-1 text-primary">
                              <span>Proposed: {formatCurrency(app.proposedRent)}</span>
                            </div>
                          )}
                        </div>

                        {/* Pipeline Stepper */}
                        <ApplicationPipelineStepper status={app.status} className="my-2 max-w-md" />

                        {app.tenant && (
                          <div className="flex flex-col gap-1 text-xs mt-2 pt-2 border-t border-border">
                            <div className="flex items-center gap-2">
                              <User className="h-3 w-3 text-primary" />
                              <span className="font-medium text-foreground">{app.tenant.name}</span>
                            </div>
                            {app.tenant.tenantInfo && (
                              <div className="space-y-1 pt-1">
                                {app.tenant.tenantInfo.occupation && (
                                  <div className="text-muted-foreground">Occupation: {app.tenant.tenantInfo.occupation}</div>
                                )}
                                {app.tenant.tenantInfo.householdSize && (
                                  <div className="text-muted-foreground">Household: {app.tenant.tenantInfo.householdSize} person(s)</div>
                                )}
                                {app.tenant.tenantInfo.religion && (
                                  <div className="text-muted-foreground">Religion: {app.tenant.tenantInfo.religion}</div>
                                )}
                                {app.tenant.tenantInfo.nationality && (
                                  <div className="text-muted-foreground">Nationality: {app.tenant.tenantInfo.nationality}</div>
                                )}
                                {app.tenant.tenantInfo.bio && (
                                  <div className="text-muted-foreground truncate">{app.tenant.tenantInfo.bio}</div>
                                )}
                              </div>
                            )}
                            <UserContactDisplay
                              user={{
                                email: app.tenant.email || '',
                                phone: app.tenant.phone,
                                emailVisibility: app.tenant.emailVisibility,
                                phoneVisibility: app.tenant.phoneVisibility,
                              }}
                              showContactButton={app.status?.toLowerCase() === 'shortlisted' || app.status?.toLowerCase() === 'selected'}
                            />
                            {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review') && (
                              <p className="text-[11px] text-muted-foreground italic">
                                🔒 Direct phone and email unlock when applicant is shortlisted.
                              </p>
                            )}
                            {app.tenant.documents && app.tenant.documents.length > 0 && (
                              <button
                                onClick={() => toggleExpandApp(app.id)}
                                className="flex items-center gap-1 text-primary hover:underline mt-1"
                              >
                                <FileText className="h-3 w-3" />
                                {expandedAppIds.has(app.id) ? 'Hide Documents' : `View Documents (${app.tenant.documents.length})`}
                                {expandedAppIds.has(app.id) ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                              </button>
                            )}
                          </div>
                        )}

                        {expandedAppIds.has(app.id) && app.tenant?.documents && app.tenant.documents.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-border">
                            <p className="text-xs font-medium text-foreground mb-2">Tenant Documents</p>
                            <div className="space-y-2">
                              {app.tenant.documents.map((doc: any) => (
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
                        {app.coverLetter && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {app.coverLetter}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 sm:border-l sm:pl-3">
                      {app.status?.toLowerCase() === 'submitted' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleReview(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Review
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleShortlist(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-amber-700 dark:text-amber-300"
                          >
                            <Star className="h-3.5 w-3.5 mr-1" />
                            Shortlist
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAccept(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-green-700 dark:text-green-300"
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Select
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeclineClick(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-red-600"
                          >
                            <X className="h-3.5 w-3.5 mr-1" />
                            Decline
                          </Button>
                        </>
                      )}
                      {app.status?.toLowerCase() === 'under_review' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleShortlist(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-amber-700 dark:text-amber-300"
                          >
                            <Star className="h-3.5 w-3.5 mr-1" />
                            Shortlist
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAccept(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-green-700 dark:text-green-300"
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Select
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeclineClick(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-red-600"
                          >
                            <X className="h-3.5 w-3.5 mr-1" />
                            Decline
                          </Button>
                        </>
                      )}
                      {app.status?.toLowerCase() === 'shortlisted' && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleAccept(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-3 text-xs bg-green-600 hover:bg-green-700 text-white"
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Select Tenant
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeclineClick(app.id)}
                            disabled={processingAppId === app.id}
                            className="h-8 px-2.5 text-xs text-red-600"
                          >
                            <X className="h-3.5 w-3.5 mr-1" />
                            Decline
                          </Button>
                        </>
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
                            Lease
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedApplication(app);
                              setPoliceVerificationDialogOpen(true);
                            }}
                            className="h-8 px-3 text-xs"
                          >
                            <Shield className="h-3.5 w-3.5 mr-1" />
                            Police Verify
                          </Button>
                        </>
                      )}
                      {app.tenant && (app.status === 'submitted' || app.status === 'shortlisted') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openChat(app.tenant!.id, app.propertyId)}
                          className="h-8 px-3 text-xs"
                        >
                          <MessageSquare className="h-3 w-3 mr-1" />
                          Message
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="h-8 px-3 text-xs text-muted-foreground"
                      >
                        <Link href={`/property-detail?id=${app.propertyId}`}>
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
              <table className="w-full min-w-[1040px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Applicant</th>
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
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium">{app.tenant?.name || app.tenantName || 'Applicant'}</p>
                        {app.tenant?.tenantInfo?.occupation && <p className="mt-1 text-xs text-muted-foreground">{app.tenant.tenantInfo.occupation}</p>}
                        {app.verifiedVisitId && <Badge variant="outline" className="mt-2 border-green-500/30 bg-green-500/10 text-green-700"><CheckCircle2 className="mr-1 h-3 w-3" />Verified visitor</Badge>}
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
                          {app.status?.toLowerCase() === 'submitted' && <>
                            <Button variant="outline" size="sm" onClick={() => handleReview(app.id)}><Eye className="mr-1 h-3.5 w-3.5" />Review</Button>
                            <Button variant="outline" size="sm" onClick={() => handleShortlist(app.id)}><Star className="mr-1 h-3.5 w-3.5" />Shortlist</Button>
                          </>}
                          {app.status?.toLowerCase() === 'under_review' && <Button variant="outline" size="sm" onClick={() => handleShortlist(app.id)}><Star className="mr-1 h-3.5 w-3.5" />Shortlist</Button>}
                          {app.status?.toLowerCase() === 'shortlisted' && <Button size="sm" onClick={() => handleAccept(app.id)}><Check className="mr-1 h-3.5 w-3.5" />Select</Button>}
                          {app.status?.toLowerCase() === 'selected' && <Button size="sm" onClick={() => { setSelectedApplication(app); setLeaseAgreementDialogOpen(true); }}><FileSignature className="mr-1 h-3.5 w-3.5" />Lease</Button>}
                          {app.tenant && <Button variant="outline" size="sm" onClick={() => openTenantProfile(app.id)}><User className="mr-1 h-3.5 w-3.5" />View Profile</Button>}
                          {app.tenant && <Button variant="ghost" size="icon" onClick={() => openChat(app.tenant!.id, app.propertyId)} aria-label="Message applicant"><MessageSquare className="h-4 w-4" /></Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </>
        )}
        <Pagination
          page={pagination.page || page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pageSize}
          onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
          onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
          pageSizeOptions={[...APPLICATION_PAGE_SIZES]}
          itemLabel="applications"
          isLoading={isLoading}
          scrollTargetRef={resultsTopRef}
          ariaLabel="Application pagination"
        />
      </div>

      {/* Applicant Profile Dialog */}
      <Dialog open={!!selectedTenantApplication} onOpenChange={(open) => { if (!open) setSelectedTenantApplication(null); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {selectedTenantApplication?.tenant && (
            <>
              <DialogHeader className="border-b border-border pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
                      {selectedTenantApplication.tenant.avatarUrl ? <img src={selectedTenantApplication.tenant.avatarUrl} alt={selectedTenantApplication.tenant.name} className="h-full w-full object-cover" /> : <User className="h-7 w-7 text-muted-foreground" />}
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="truncate text-xl">{selectedTenantApplication.tenant.name}</DialogTitle>
                      <DialogDescription className="mt-1">Applicant profile for {selectedTenantApplication.property?.title || 'this property'}</DialogDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setSelectedTenantApplication(null)} className="shrink-0">
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </DialogHeader>
              {profileLoading ? (
                <div className="space-y-4 py-2"><Skeleton variant="text" className="h-5 w-40" /><div className="grid grid-cols-2 gap-3">{[1, 2, 3, 4].map((item) => <Skeleton key={item} variant="rectangular" className="h-16 rounded-md" />)}</div></div>
              ) : (
                <div className="space-y-6 py-2">
                  <section>
                    <h3 className="mb-3 text-sm font-semibold">Applicant profile</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {selectedTenantApplication.tenant.tenantInfo?.occupation && <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Occupation</p><p className="mt-1 font-medium">{selectedTenantApplication.tenant.tenantInfo.occupation}</p></div>}
                      {selectedTenantApplication.tenant.tenantInfo?.householdSize && <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Household</p><p className="mt-1 font-medium">{selectedTenantApplication.tenant.tenantInfo.householdSize} person(s)</p></div>}
                      {selectedTenantApplication.tenant.tenantInfo?.religion && <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Religion</p><p className="mt-1 font-medium">{selectedTenantApplication.tenant.tenantInfo.religion}</p></div>}
                      {selectedTenantApplication.tenant.tenantInfo?.nationality && <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Nationality</p><p className="mt-1 font-medium">{selectedTenantApplication.tenant.tenantInfo.nationality}</p></div>}
                    </div>
                    {selectedTenantApplication.tenant.tenantInfo?.bio && <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">{selectedTenantApplication.tenant.tenantInfo.bio}</p>}
                  </section>
                  <section>
                    <h3 className="mb-3 text-sm font-semibold">Application details</h3>
                    <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Submitted</p><p className="mt-1 font-medium">{selectedTenantApplication.createdAt ? new Date(selectedTenantApplication.createdAt).toLocaleDateString() : '-'}</p></div><div><p className="text-xs text-muted-foreground">Proposed rent</p><p className="mt-1 font-medium">{selectedTenantApplication.proposedRent ? formatCurrency(selectedTenantApplication.proposedRent) : 'Not specified'}</p></div><div><p className="text-xs text-muted-foreground">Move-in</p><p className="mt-1 font-medium">{selectedTenantApplication.moveInDate ? new Date(selectedTenantApplication.moveInDate).toLocaleDateString() : 'Flexible'}</p></div></div>
                    {selectedTenantApplication.coverLetter && <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm"><span className="font-medium">Cover note:</span> {selectedTenantApplication.coverLetter}</p>}
                  </section>
                  <section><h3 className="mb-3 text-sm font-semibold">Contact</h3><div className="rounded-md border border-border p-3"><UserContactDisplay user={{ email: selectedTenantApplication.tenant.email || '', phone: selectedTenantApplication.tenant.phone, emailVisibility: selectedTenantApplication.tenant.emailVisibility, phoneVisibility: selectedTenantApplication.tenant.phoneVisibility }} showContactButton={['shortlisted', 'selected'].includes(selectedTenantApplication.status?.toLowerCase())} onContactViaPlatform={() => openChat(selectedTenantApplication.tenant!.id, selectedTenantApplication.propertyId)} /></div></section>
                  <section>
                    <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Documents</h3><Badge variant="outline">{selectedTenantApplication.tenant.documents?.length || 0} files</Badge></div>
                    {selectedTenantApplication.tenant.documents?.length ? <div className="grid gap-3 sm:grid-cols-2">{selectedTenantApplication.tenant.documents.map((doc: any) => { const isImage = doc.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(doc.fileName || ''); const isPdf = doc.mimeType === 'application/pdf' || /\.pdf$/i.test(doc.fileName || ''); return <div key={doc.id} className="overflow-hidden rounded-md border border-border">{isImage && <button type="button" className="block h-32 w-full bg-muted" onClick={() => setPreviewDocument(doc)}><img src={doc.fileUrl} alt={doc.fileName} className="h-full w-full object-cover" /></button>}<div className="flex items-center gap-3 p-3"><FileText className="h-5 w-5 shrink-0 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{doc.fileName}</p><p className="text-xs text-muted-foreground">{formatFileSize(doc.fileSize)}</p></div>{(isImage || isPdf) && <Button variant="ghost" size="icon" onClick={() => setPreviewDocument(doc)}><Eye className="h-4 w-4" /></Button>}<Button variant="ghost" size="icon" asChild><a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a></Button></div></div>; })}</div> : <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No documents uploaded</div>}
                  </section>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewDocument} onOpenChange={(open) => { if (!open) setPreviewDocument(null); }}>
        <DialogContent className="max-h-[90vh] max-w-4xl"><DialogHeader><DialogTitle>{previewDocument?.fileName || 'Document preview'}</DialogTitle></DialogHeader>{previewDocument && (/\.(png|jpe?g|webp)$/i.test(previewDocument.fileName || '') || previewDocument.mimeType?.startsWith('image/')) && <img src={previewDocument.fileUrl} alt={previewDocument.fileName} className="max-h-[70vh] w-full rounded-md object-contain" />}{previewDocument && (previewDocument.mimeType === 'application/pdf' || /\.pdf$/i.test(previewDocument.fileName || '')) && <iframe src={previewDocument.fileUrl} title={previewDocument.fileName} className="h-[70vh] w-full rounded-md border border-border" />}</DialogContent>
      </Dialog>

      {/* Decline Confirmation Dialog */}
      <Dialog open={declineDialogOpen} onOpenChange={setDeclineDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline Application</DialogTitle>
            <DialogDescription>
              Are you sure you want to decline this rental application? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeclineDialogOpen(false)}
              disabled={processingAppId === appToDecline}
            >
              Keep Application
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDecline}
              disabled={processingAppId === appToDecline}
            >
              {processingAppId === appToDecline ? 'Declining...' : 'Decline Application'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Document Preview</DialogTitle>
          </DialogHeader>
          {previewImage && (
            <img
              src={previewImage}
              alt="Document preview"
              className="w-full h-auto rounded-lg"
            />
          )}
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
          userRole="landlord"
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
          tenantName={selectedApplication.tenant?.name || ''}
          landlordName={user?.name || ''}
          userRole="landlord"
          onSuccess={() => {
            loadApplications();
          }}
        />
      )}

      {/* Police Verification Dialog */}
      {selectedApplication && (
        <PoliceVerificationDialog
          open={policeVerificationDialogOpen}
          onOpenChange={setPoliceVerificationDialogOpen}
          tenantId={selectedApplication.tenantId}
          propertyId={selectedApplication.propertyId}
          applicationId={selectedApplication.id}
          tenantName={selectedApplication.tenant?.name || ''}
          propertyTitle={selectedApplication.property?.title || ''}
          onSuccess={() => {
            loadApplications();
          }}
        />
      )}
    </>
  );
}

export default function LandlordApplicationsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]">Loading...</div>}>
      <LandlordApplicationsContent />
    </Suspense>
  );
}
