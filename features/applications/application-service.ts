// Application Service connected to live backend API
import React from 'react';
import { RentalApplication, ApplicationStatus } from '@/types';
import { apiClient } from '@/lib/api-client';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

export const applicationService = {
  // Get applications for tenant
  getApplicationsByTenant: async (
    _tenantId: string,
    query?: { page?: number; limit?: number; status?: string; search?: string },
  ): Promise<RentalApplication[]> => {
    const res = await apiClient.applications.getMyApplications(query);
    return Array.isArray(res) ? res : res?.data || [];
  },

  getTenantApplicationsPaginated: async (
    query?: { page?: number; limit?: number; status?: string; search?: string },
    requestOptions?: { signal?: AbortSignal },
  ) => {
    return await apiClient.applications.getMyApplications(query, requestOptions);
  },

  // Get applications for landlord
  getApplicationsByLandlord: async (_landlordId: string, propertyId?: string, query?: { page?: number; pageSize?: number; search?: string; status?: string }) => {
    return await apiClient.applications.getLandlordApplications({ propertyId, ...query });
  },

  // Get applications for property
  getApplicationsByProperty: async (propertyId: string): Promise<RentalApplication[]> => {
    const result = await apiClient.applications.getLandlordApplications({ propertyId });
    return result.data;
  },

  // Create application
  createApplication: async (application: {
    propertyId: string;
    coverLetter?: string;
    moveInDate?: Date | string;
    proposedRent?: number;
  }): Promise<any> => {
    return await apiClient.applications.create(application.propertyId, {
      coverNote: application.coverLetter,
      moveInDate: application.moveInDate,
      proposedRent: application.proposedRent,
    });
  },

  // Update application status
  updateApplicationStatus: async (id: string, status: ApplicationStatus | string): Promise<any> => {
    // Convert frontend status to backend enum
    let backendStatus = status.toUpperCase();
    if (status === 'accepted') backendStatus = 'SELECTED';
    if (status === 'declined') backendStatus = 'REJECTED';
    if (status === 'pending') backendStatus = 'SUBMITTED';

    return await apiClient.applications.updateStatus(id, backendStatus);
  },

  // Shortlist application
  shortlistApplication: async (id: string): Promise<boolean> => {
    return (await applicationService.updateApplicationStatus(id, 'SHORTLISTED')) !== null;
  },

  // Review application
  reviewApplication: async (id: string): Promise<boolean> => {
    return (await applicationService.updateApplicationStatus(id, 'UNDER_REVIEW')) !== null;
  },

  // Accept application
  acceptApplication: async (id: string): Promise<boolean> => {
    return (await applicationService.updateApplicationStatus(id, 'SELECTED')) !== null;
  },

  // Decline application
  declineApplication: async (id: string): Promise<boolean> => {
    return (await applicationService.updateApplicationStatus(id, 'REJECTED')) !== null;
  },

  // Withdraw application
  withdrawApplication: async (id: string): Promise<boolean> => {
    return (await applicationService.updateApplicationStatus(id, 'WITHDRAWN')) !== null;
  },
};

export const useApplications = (arg1?: string, arg2?: string, arg3?: string) => {
  let userRole: 'tenant' | 'landlord' = 'tenant';
  let userId: string = '';
  const propertyId: string | undefined = arg3;

  if (arg1 === 'tenant' || arg1 === 'landlord') {
    userRole = arg1;
    userId = arg2 || '';
  } else if (arg2 === 'tenant' || arg2 === 'landlord') {
    userRole = arg2;
    userId = arg1 || '';
  } else {
    userId = arg1 || '';
  }

  const [applications, setApplications] = React.useState<any[]>([]);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const latestQueryRef = React.useRef<{ page?: number; pageSize?: number; search?: string; status?: string } | undefined>(undefined);

  const fetchApplications = React.useCallback(async (query?: { page?: number; pageSize?: number; search?: string; status?: string }) => {
    if (!userId) return;
    latestQueryRef.current = query;
    setIsLoading(true);
    setError(null);
    try {
      let data: any[] = [];
      if (userRole === 'landlord') {
        const result = await applicationService.getApplicationsByLandlord(userId, propertyId, query);
        data = result.data;
        setPagination({
          page: result.page,
          limit: result.limit ?? result.pageSize ?? 25,
          total: result.total,
          totalPages: result.totalPages,
        });
      } else {
        const result = await apiClient.applications.getMyApplications({
          page: query?.page ?? 1,
          limit: query?.pageSize ?? 25,
          status: query?.status,
          search: query?.search,
        });
        data = result.data;
        setPagination({
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        });
      }
      setApplications(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch applications');
    } finally {
      setIsLoading(false);
    }
  }, [userId, userRole, propertyId]);

  React.useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/applications')) void fetchApplications(latestQueryRef.current);
  }), [fetchApplications]);

  const updateStatus = async (id: string, status: ApplicationStatus) => {
    try {
      await applicationService.updateApplicationStatus(id, status);
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status } : a)),
      );
      return true;
    } catch {
      return false;
    }
  };

  const cancelApplication = async (id: string) => {
    return applicationService.withdrawApplication(id);
  };

  const shortlistApplication = async (id: string) => {
    return applicationService.shortlistApplication(id);
  };

  const reviewApplication = async (id: string) => {
    return applicationService.reviewApplication(id);
  };

  const acceptApplication = async (id: string) => {
    return applicationService.acceptApplication(id);
  };

  const declineApplication = async (id: string) => {
    return applicationService.declineApplication(id);
  };

  return {
    applications,
    pagination,
    isLoading,
    error,
    fetchApplications,
    updateStatus,
    cancelApplication,
    reviewApplication,
    shortlistApplication,
    acceptApplication,
    declineApplication,
  };
};
