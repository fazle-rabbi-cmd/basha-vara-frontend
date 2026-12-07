// Visit Service connected to live backend API
import React from 'react';
import { VisitRequest, VisitStatus } from '@/types';
import { apiClient } from '@/lib/api-client';
import type { LandlordVisitQuery } from '@/lib/api-client';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

export const visitService = {
  // Get visit requests for tenant
  getVisitsByTenant: async (
    _tenantId: string,
    query?: { page?: number; limit?: number; status?: string; search?: string },
  ): Promise<VisitRequest[]> => {
    const res = await apiClient.visits.getMyVisits(query);
    return Array.isArray(res) ? res : res?.data || [];
  },

  getTenantVisitsPaginated: async (
    query?: { page?: number; limit?: number; status?: string; search?: string },
    requestOptions?: { signal?: AbortSignal },
  ) => {
    return await apiClient.visits.getMyVisits(query, requestOptions);
  },

  // Get visit requests for landlord
  getVisitsByLandlord: async (_landlordId: string, query?: LandlordVisitQuery) => {
    return await apiClient.visits.getLandlordVisits(query);
  },

  // Get visit requests for property
  getVisitsByProperty: async (propertyId: string): Promise<VisitRequest[]> => {
    const page = await apiClient.visits.getLandlordVisits({ propertyId, pageSize: 100 });
    return page.data as VisitRequest[];
  },

  // Create visit request
  createVisitRequest: async (visit: {
    propertyId: string;
    requestedDate: Date | string;
    requestedTime: string;
    notes?: string;
  }): Promise<any> => {
    return await apiClient.visits.create(visit.propertyId, {
      requestedDate: visit.requestedDate,
      requestedTime: visit.requestedTime,
      message: visit.notes,
    });
  },

  // Update visit status
  updateVisitStatus: async (id: string, status: VisitStatus): Promise<any> => {
    return await apiClient.visits.updateStatus(id, status);
  },

  // Cancel visit request
  cancelVisitRequest: async (id: string): Promise<boolean> => {
    await apiClient.visits.updateStatus(id, 'CANCELLED');
    return true;
  },
};

export const useVisits = (arg1?: string, arg2?: string) => {
  let userRole: 'tenant' | 'landlord' = 'tenant';
  let userId: string = '';

  if (arg1 === 'tenant' || arg1 === 'landlord') {
    userRole = arg1;
    userId = arg2 || '';
  } else if (arg2 === 'tenant' || arg2 === 'landlord') {
    userRole = arg2;
    userId = arg1 || '';
  } else {
    userId = arg1 || '';
  }

  const [visits, setVisits] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const latestQueryRef = React.useRef<LandlordVisitQuery | undefined>(undefined);

  const fetchVisits = React.useCallback(async (query?: LandlordVisitQuery): Promise<any[]> => {
    if (!userId) return [];
    latestQueryRef.current = query;
    setIsLoading(true);
    setError(null);
    try {
      let data: any[] = [];
      if (userRole === 'landlord') {
        const result = await visitService.getVisitsByLandlord(userId, query);
        data = result.data;
        setPagination({
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        });
      } else {
        const result = await apiClient.visits.getMyVisits({
          page: query?.page ?? 1,
          limit: query?.limit ?? query?.pageSize ?? 25,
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
      setVisits(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch visits');
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [userId, userRole]);

  React.useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/visits')) void fetchVisits(latestQueryRef.current);
  }), [fetchVisits]);

  const updateStatus = async (id: string, status: VisitStatus) => {
    try {
      await visitService.updateVisitStatus(id, status);
      setVisits((prev) =>
        prev.map((v) => (v.id === id ? { ...v, status } : v)),
      );
      return true;
    } catch {
      return false;
    }
  };

  const cancelVisit = async (id: string) => {
    return visitService.cancelVisitRequest(id);
  };

  const acceptVisit = async (id: string) => {
    return visitService.updateVisitStatus(id, 'accepted' as VisitStatus);
  };

  const declineVisit = async (id: string) => {
    return visitService.updateVisitStatus(id, 'declined' as VisitStatus);
  };

  return {
    visits,
    pagination,
    isLoading,
    error,
    fetchVisits,
    updateStatus,
    cancelVisit,
    acceptVisit,
    declineVisit,
  };
};
