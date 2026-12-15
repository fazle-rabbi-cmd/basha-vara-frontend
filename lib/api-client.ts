import {
  Property,
  User,
  UserRole,
  ListingStatus,
  VisitRequest,
  VisitStatus,
  RentalApplication,
  Notification as AppNotification,
  Amenity,
  PropertySearchParams,
  PaginatedResponse,
  LoginCredentials,
  RegisterData,
  SystemPermission,
} from '@/types';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { emitApiMutation, subscribeToApiMutations } from '@/lib/app-mutation-events';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:4000/api/v1'
    : 'https://basha-vara-backend.onrender.com/api/v1');

const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_DURATION = 2 * 60 * 1000;
const pendingRequests = new Map<string, Promise<any>>();
let cacheVersion = 0;

subscribeToApiMutations(({ crossTab }) => {
  if (!crossTab) return;
  cacheVersion += 1;
  cache.clear();
  pendingRequests.clear();
});

export interface LandlordVisitQuery {
  page?: number;
  limit?: number;
  pageSize?: number;
  search?: string;
  status?: 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled' | 'expired';
  propertyId?: string;
}

export interface LandlordVisitRecord extends Omit<VisitRequest, 'landlordId' | 'property'> {
  landlordId?: string;
  propertyTitle?: string;
  property?: Property | Pick<Property, 'id' | 'title' | 'area' | 'city' | 'photos'>;
  tenant?: {
    id: string;
    name: string;
    avatarUrl?: string;
    tenantInfo?: Record<string, unknown>;
  };
}

class ApiError extends Error {
  statusCode: number;
  data: any;

  constructor(message: string, statusCode: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.data = data;
  }
}

// Helper to normalize status between backend (PUBLISHED, PAUSED, RENTED, DRAFT, ARCHIVED) and frontend
export function normalizeListingStatus(status: string): ListingStatus {
  switch (status?.toUpperCase()) {
    case 'PUBLISHED':
      return 'available';
    case 'RENTED':
      return 'rented';
    case 'PAUSED':
      return 'paused';
    case 'DRAFT':
      return 'draft';
    case 'ARCHIVED':
      return 'archived';
    default:
      return (status as ListingStatus) || 'available';
  }
}

export function denormalizeListingStatus(status: ListingStatus): string {
  switch (status) {
    case 'available':
      return 'PUBLISHED';
    case 'rented':
      return 'RENTED';
    case 'paused':
      return 'PAUSED';
    case 'draft':
      return 'DRAFT';
    case 'archived':
      return 'ARCHIVED';
    default:
      return 'PUBLISHED';
  }
}

function serializePropertyStatus(status?: string): string | undefined {
  if (!status) return undefined;
  switch (status.trim().toUpperCase()) {
    case 'DRAFT':
      return 'DRAFT';
    case 'AVAILABLE':
    case 'PUBLISHED':
      return 'PUBLISHED';
    case 'PAUSED':
      return 'PAUSED';
    case 'RENTED':
      return 'RENTED';
    case 'ARCHIVED':
      return 'ARCHIVED';
  }
  return denormalizeListingStatus(status as ListingStatus);
}

function serializeDepositAmount(data: any): number | null | undefined {
  const amount = data.depositAmount !== undefined ? data.depositAmount : data.deposit;
  if (amount === null) return null;
  if (amount === undefined || amount === '') return undefined;
  return Number(amount);
}

export function normalizeProperty(raw: any): Property {
  if (!raw) return raw;
  return {
    id: raw.id,
    landlordId: raw.landlordId || raw.landlord?.id || '',
    title: raw.title || '',
    description: raw.description || '',
    propertyType: (raw.propertyType?.toLowerCase() || 'apartment') as any,
    address: raw.addressLine || raw.address || '',
    area: raw.area || '',
    city: raw.city || undefined,
    district: raw.district || undefined,
    rent: Number(raw.rentAmount ?? raw.rent ?? 0),
    deposit: raw.depositAmount !== null && raw.depositAmount !== undefined ? Number(raw.depositAmount) : (raw.deposit !== null && raw.deposit !== undefined ? Number(raw.deposit) : undefined),
    size: raw.areaSqft ?? raw.size,
    bedrooms: Number(raw.bedrooms || 1),
    bathrooms: Number(raw.bathrooms || 1),
    floor: raw.floor !== null && raw.floor !== undefined ? Number(raw.floor) : undefined,
    totalFloors: raw.totalFloors !== null && raw.totalFloors !== undefined ? Number(raw.totalFloors) : undefined,
    balconyCount: raw.balconyCount !== null && raw.balconyCount !== undefined ? Number(raw.balconyCount) : undefined,
    lat: raw.lat ?? undefined,
    lng: raw.lng ?? undefined,
    lockedByVisitId: raw.lockedByVisitId,
    lockedUntil: raw.lockedUntil ? new Date(raw.lockedUntil) : undefined,
    availableFrom: raw.availableFrom ? new Date(raw.availableFrom) : new Date(),
    status: normalizeListingStatus(raw.status),
    amenities: (raw.amenities || []).map((a: any) => (a.amenity ? a.amenity : a)),
    photos: raw.photos || [],
    rules: Array.isArray(raw.rules) ? raw.rules : [],
    preferences: Array.isArray(raw.preferences) ? raw.preferences : [],
    viewCount: Number(raw.viewCount || 0),
    favouriteCount: Number(raw.favouriteCount || 0),
    // Landlord Preferences & Rules
    allowedOccupation: raw.allowedOccupation || undefined,
    allowedMaritalStatus: raw.allowedMaritalStatus || undefined,
    allowedFamilyType: raw.allowedFamilyType || undefined,
    maxOccupancy: raw.maxOccupancy !== null && raw.maxOccupancy !== undefined ? Number(raw.maxOccupancy) : undefined,
    minChildrenAge: raw.minChildrenAge !== null && raw.minChildrenAge !== undefined ? Number(raw.minChildrenAge) : undefined,
    maxChildrenAge: raw.maxChildrenAge !== null && raw.maxChildrenAge !== undefined ? Number(raw.maxChildrenAge) : undefined,
    allowInfants: raw.allowInfants !== undefined && raw.allowInfants !== null ? Boolean(raw.allowInfants) : undefined,
    allowToddlers: raw.allowToddlers !== undefined && raw.allowToddlers !== null ? Boolean(raw.allowToddlers) : undefined,
    allowSchoolAge: raw.allowSchoolAge !== undefined && raw.allowSchoolAge !== null ? Boolean(raw.allowSchoolAge) : undefined,
    allowTeens: raw.allowTeens !== undefined && raw.allowTeens !== null ? Boolean(raw.allowTeens) : undefined,
    allowPets: raw.allowPets !== undefined && raw.allowPets !== null ? Boolean(raw.allowPets) : undefined,
    allowSmoking: raw.allowSmoking !== undefined && raw.allowSmoking !== null ? Boolean(raw.allowSmoking) : undefined,
    strictReturnTime: raw.strictReturnTime !== undefined && raw.strictReturnTime !== null ? Boolean(raw.strictReturnTime) : undefined,
    minReturnTime: raw.minReturnTime || undefined,
    quietHoursStart: raw.quietHoursStart || undefined,
    quietHoursEnd: raw.quietHoursEnd || undefined,
    preferredGender: raw.preferredGender || undefined,
    landlord: raw.landlord ? {
      id: raw.landlord.id,
      fullName: raw.landlord.fullName,
      email: raw.landlord.email,
      phone: raw.landlord.phone,
      avatarUrl: raw.landlord.avatarUrl,
    } : undefined,
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };
}

export function normalizeUser(raw: any): User {
  if (!raw) return raw;
  const primaryRole = (
    Array.isArray(raw.roles) && raw.roles.length > 0
      ? typeof raw.roles[0] === 'string'
        ? raw.roles[0].toLowerCase()
        : raw.roles[0].role?.toLowerCase()
      : raw.role?.toLowerCase() || 'tenant'
  ) as UserRole;

  const rolesArray = Array.isArray(raw.roles)
    ? raw.roles.map((r: string | { role?: string }) => typeof r === 'string' ? r.toLowerCase() : r.role?.toLowerCase()).filter((r: string | undefined): r is string => r != null)
    : raw.role ? [raw.role.toLowerCase()] : [primaryRole];

  return {
    id: raw.id,
    email: raw.email,
    name: raw.fullName || raw.name || (raw.email?.split ? raw.email.split('@')[0] : 'User'),
    phone: raw.phone || undefined,
    avatarUrl: raw.avatarUrl || undefined,
    homeDistrict: raw.homeDistrict || undefined,
    tenantProfile: raw.tenantProfile ? {
      ...raw.tenantProfile,
      bio: raw.tenantProfile.bio || undefined,
    } : undefined,
    landlordProfile: raw.landlordProfile ? {
      ...raw.landlordProfile,
      bio: raw.landlordProfile.bio || undefined,
    } : undefined,
    hasPassword: typeof raw.hasPassword === 'boolean' ? raw.hasPassword : undefined,
    role: (raw.activeRole ? String(raw.activeRole).toLowerCase() : primaryRole) as UserRole,
    activeRole: (raw.activeRole ? String(raw.activeRole).toLowerCase() : primaryRole) as UserRole,
    roles: rolesArray,
    permissions: Array.isArray(raw.effectivePermissions)
      ? raw.effectivePermissions
      : Array.isArray(raw.permissions)
        ? raw.permissions
        : [],
    effectivePermissions: Array.isArray(raw.effectivePermissions)
      ? raw.effectivePermissions
      : Array.isArray(raw.permissions)
        ? raw.permissions
        : [],
    status: raw.status || 'ACTIVE',
    emailVisibility: raw.emailVisibility || 'MASKED',
    phoneVisibility: raw.phoneVisibility || 'MASKED',
    revealContactAfterMilestone: raw.revealContactAfterMilestone || 'APPLICATION_SHORTLISTED',
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };
}

// NOTE: Token refresh logic will be added when backend implements refresh tokens
// Current implementation uses access tokens only (refresh tokens marked as "to be implemented" in backend)
// Future enhancement: Implement refresh token rotation with 401 error handling

async function fetchJson<T>(
  endpoint: string,
  options: RequestInit = {},
  retries: number = 3,
  delay: number = 1000,
  bypassCache: boolean = false,
  isRetry: boolean = false,
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const method = options.method || 'GET';
  const cacheKey = `${method}:${url}`;
  const requestCacheVersion = cacheVersion;

  // Request deduplication - prevent duplicate simultaneous requests (skip when caller passes AbortSignal so one caller aborting never cancels another)
  if (method === 'GET' && !isRetry && !options.signal && pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey) as Promise<T>;
  }

  // Check cache for GET requests (unless bypassing cache)
  if (method === 'GET' && typeof window !== 'undefined' && !bypassCache && !options.signal) {
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data as T;
    }
  }

  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('basha_vara_token');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const requestPromise = (async () => {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      // Handle 401 Unauthorized - clear token and redirect to login
      // BUT don't redirect if this is an auth endpoint (login/register/google) or already on login page
      if (response.status === 401) {
        const isAuthEndpoint =
          endpoint.includes('/auth/login') ||
          endpoint.includes('/auth/register') ||
          endpoint.includes('/auth/refresh') ||
          endpoint.includes('/auth/forgot-password') ||
          endpoint.includes('/auth/reset-password') ||
          endpoint.includes('/auth/set-password') ||
          endpoint.includes('/auth/google');
        const isOnLoginPage = typeof window !== 'undefined' && window.location.pathname.includes('/login');

        if (typeof window !== 'undefined') {
          localStorage.removeItem('basha_vara_token');
          // Only redirect if not on auth endpoint and not already on login page
          if (!isAuthEndpoint && !isOnLoginPage) {
            window.location.href = '/login';
          }
        }
        // For auth endpoints, show the actual error message from backend
        // For other endpoints, show generic session expired message
        const errorMessage = isAuthEndpoint
          ? (typeof data === 'object' && data?.message
              ? Array.isArray(data.message)
                ? data.message.join(', ')
                : data.message
              : response.statusText || 'Authentication failed')
          : 'Session expired. Please log in again.';

        throw new ApiError(errorMessage, 401, data);
      }

      // Retry on 5xx errors or network failures
      if (retries > 0 && (response.status >= 500 || !response.status)) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        return fetchJson<T>(endpoint, options, retries - 1, delay * 2, bypassCache, true);
      }

      const errorMessage =
        (typeof data === 'object' && data?.message)
          ? Array.isArray(data.message)
            ? data.message.join(', ')
            : data.message
          : response.statusText || 'Request failed';

      throw new ApiError(errorMessage, response.status, data);
    }

    // Cache successful GET responses (unless bypassing cache)
    if (method !== 'GET' && typeof window !== 'undefined') {
      clearCache();
      if (!endpoint.startsWith('/auth/')) {
        emitApiMutation(endpoint, method);
      }
    }

    if (method === 'GET' && typeof window !== 'undefined' && !bypassCache && requestCacheVersion === cacheVersion) {
      cache.set(cacheKey, { data, timestamp: Date.now() });
    }

    return data as T;
  })();

  // Store promise for deduplication and clean up once settled
  if (method === 'GET' && !isRetry && !options.signal) {
    pendingRequests.set(cacheKey, requestPromise);
    const cleanupPending = () => {
      if (pendingRequests.get(cacheKey) === requestPromise) {
        pendingRequests.delete(cacheKey);
      }
    };
    void requestPromise.then(cleanupPending, cleanupPending);
  }

  return requestPromise;
}

export function clearCache() {
  cacheVersion += 1;
  cache.clear();
  pendingRequests.clear();
}

export const apiClient = {
  // Authentication & Session
  auth: {
    login: async (credentials: LoginCredentials): Promise<{ user: User; accessToken: string }> => {
      const data = await fetchJson<{ accessToken: string; user: any }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });

      if (typeof window !== 'undefined' && data.accessToken) {
        localStorage.setItem('basha_vara_token', data.accessToken);
      }

      return {
        accessToken: data.accessToken,
        user: normalizeUser(data.user),
      };
    },

    register: async (registerData: RegisterData): Promise<{ user: User; accessToken: string }> => {
      const data = await fetchJson<{ accessToken: string; user: any }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: registerData.email,
          password: registerData.password,
          fullName: registerData.name,
          phone: registerData.phone,
          role: registerData.role?.toUpperCase(),
        }),
      });

      if (typeof window !== 'undefined' && data.accessToken) {
        localStorage.setItem('basha_vara_token', data.accessToken);
      }

      return {
        accessToken: data.accessToken,
        user: normalizeUser(data.user),
      };
    },

    logout: async (): Promise<void> => {
      try {
        await fetchJson('/auth/logout', { method: 'POST' });
      } catch {
        // Ignore logout network failures
      } finally {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('basha_vara_token');
        }
      }
    },

    getMe: async (): Promise<User> => {
      const data = await fetchJson<any>('/auth/me', { method: 'GET' });
      return typeof data === 'object' && data !== null ? normalizeUser(data) : data;
    },

    googleLogin: async (credential: string, role?: 'tenant' | 'landlord'): Promise<{ user: User; accessToken: string }> => {
      const data = await fetchJson<{ accessToken: string; user: any }>('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential, role: role?.toUpperCase() }),
      });

      if (typeof window !== 'undefined' && data.accessToken) {
        localStorage.setItem('basha_vara_token', data.accessToken);
      }

      return {
        accessToken: data.accessToken,
        user: normalizeUser(data.user),
      };
    },

    requestPasswordLink: async (email: string): Promise<{ message: string }> => {
      return fetchJson<{ message: string }>('/auth/password/request-link', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },

    completePasswordSetup: async (token: string, password: string): Promise<{ message: string }> => {
      return fetchJson<{ message: string }>('/auth/password/complete-setup', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
    },

    changePassword: async (currentPassword: string, newPassword: string): Promise<{ message: string }> => {
      return fetchJson<{ message: string }>('/auth/password/change', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    },
  },

  // Users & Profiles
  users: {
    getActiveRole: async () => fetchJson<{ activeRole: string; assignedRoles: string[]; effectivePermissions: SystemPermission[] }>('/users/active-role'),
    switchActiveRole: async (activeRole: 'TENANT' | 'LANDLORD' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN') =>
      fetchJson<{ activeRole: string; effectivePermissions: SystemPermission[] }>('/users/active-role', {
        method: 'PATCH',
        body: JSON.stringify({ activeRole }),
      }),
    getMyProfile: async (): Promise<User> => {
      const data = await fetchJson<any>('/users/me');
      return normalizeUser(data);
    },
    getPublicProfile: async (id: string): Promise<any> => {
      return fetchJson<any>(`/users/public/${id}`);
    },
    getById: async (id: string): Promise<User> => {
      const data = await fetchJson<any>(`/users/${id}`);
      return normalizeUser(data);
    },
    updateMe: async (dto: { fullName?: string; phone?: string; avatarUrl?: string; homeDistrict?: string }) => {
      const data = await fetchJson<any>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
      return normalizeUser(data);
    },
    updateTenantProfile: async (dto: any) => {
      return fetchJson<any>('/users/me/tenant-profile', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    updateLandlordProfile: async (dto: any) => {
      return fetchJson<any>('/users/me/landlord-profile', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    updateContactPrivacy: async (dto: {
      emailVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
      phoneVisibility?: 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
      revealContactAfterMilestone?: 'NEVER' | 'VISIT_SCHEDULED' | 'APPLICATION_SUBMITTED' | 'APPLICATION_SHORTLISTED' | 'APPLICATION_ACCEPTED' | 'PAYMENT_INITIATED';
    }) => {
      return fetchJson<any>('/users/me/contact-privacy', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    getProfileCompletion: async (): Promise<{
      percentage: number;
      completed: string[];
      missing: string[];
    }> => {
      const res = await fetchJson<{
        percentage: number;
        completed: string[];
        missing: string[];
      }>('/users/me/profile-completion');
      return res || { percentage: 0, completed: [], missing: [] };
    },
    getLocationPreference: async (): Promise<{
      city: string;
      district: string;
      preferredAreas: string;
      locationEnabled: boolean;
    }> => {
      const res = await fetchJson<{
        city: string | null;
        district: string | null;
        preferredAreas: string | null;
        locationEnabled: boolean;
      }>('/users/me/location-preference');
      return {
        city: res?.city || '',
        district: res?.district || '',
        preferredAreas: res?.preferredAreas || '',
        locationEnabled: res?.locationEnabled ?? true,
      };
    },
    updateLocationPreference: async (dto: {
      city?: string;
      district?: string;
      preferredAreas?: string;
      locationEnabled?: boolean;
    }) => {
      return fetchJson<any>('/users/me/location-preference', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    getLocationSuggestions: async (params: {
      level: 'district' | 'city' | 'area';
      query: string;
      district?: string;
      city?: string;
    }): Promise<Array<{ value: string; context?: string }>> => {
      const queryParams = new URLSearchParams({
        level: params.level,
        query: params.query,
      });
      if (params.district) queryParams.append('district', params.district);
      if (params.city) queryParams.append('city', params.city);
      
      const res = await fetchJson<Array<{ value: string; context?: string }>>(
        `/properties/location-suggestions?${queryParams.toString()}`
      );
      return res || [];
    },
  },

  // Messages
  messages: {
    send: async (dto: {
      receiverId: string;
      content?: string;
      messageType?: 'TEXT' | 'IMAGE' | 'DOCUMENT' | 'SYSTEM';
      propertyId?: string;
    }) => {
      return fetchJson<any>('/messages', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    getMessages: async (userId?: string, propertyId?: string) => {
      const query = new URLSearchParams();
      if (userId) query.append('userId', userId);
      if (propertyId) query.append('propertyId', propertyId);
      const q = query.toString();
      return fetchJson<any[]>(`/messages${q ? `?${q}` : ''}`, {}, 3, 1000, true);
    },
    getConversations: async (role?: string) => {
      const query = new URLSearchParams();
      if (role) query.set('role', role);
      const qs = query.toString();
      return fetchJson<any[]>(`/messages/conversations${qs ? `?${qs}` : ''}`, {}, 3, 1000, true);
    },
    markAsRead: async (messageId: string) => {
      return fetchJson<any>(`/messages/${messageId}/read`, {
        method: 'PATCH',
      });
    },
    markConversationAsRead: async (userId: string) => {
      return fetchJson<any>(`/messages/conversation/${userId}/read`, {
        method: 'PATCH',
      });
    },
  },

  // Properties Catalog & Management
  properties: {
    getQuickFilterFacets: async (): Promise<{
      propertyTypes: Array<{ value: string; count: number }>;
      areas: Array<{ value: string; count: number }>;
    }> => {
      return (await fetchJson<{
        propertyTypes: Array<{ value: string; count: number }>;
        areas: Array<{ value: string; count: number }>;
      }>('/properties/quick-filter-facets')) || { propertyTypes: [], areas: [] };
    },

    getLocationSuggestions: async (params: {
      level: 'district' | 'city' | 'area';
      query: string;
      district?: string;
      city?: string;
    }): Promise<{ value: string; context: string }[]> => {
      const query = new URLSearchParams({ level: params.level, query: params.query });
      if (params.district) query.append('district', params.district);
      if (params.city) query.append('city', params.city);
      return (await fetchJson<{ value: string; context: string }[]>(
        `/properties/location-suggestions?${query.toString()}`,
        {},
        0,
        0,
      )) || [];
    },

    getAll: async (
      params?: PropertySearchParams,
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<Property>> => {
      const query = new URLSearchParams();

      if (params?.searchQuery) query.append('search', params.searchQuery);
      if (params?.page) query.append('page', params.page.toString());
      if (params?.limit) query.append('limit', params.limit.toString());
      if (params?.sortBy) query.append('sortBy', params.sortBy === 'rent' ? 'rentAmount' : params.sortBy);
      if (params?.sortOrder) query.append('sortOrder', params.sortOrder);

      if (params?.filters) {
        const { area, areas, city, district, minRent, maxRent, bedrooms, bathrooms, availableBy, amenities, propertyType, status } = params.filters;
        if (area) query.append('area', area);
        if (areas?.length) query.append('areas', areas.join(','));
        if (city) query.append('city', city);
        if (district) query.append('district', district);
        if (minRent !== undefined) query.append('minRent', minRent.toString());
        if (maxRent !== undefined) query.append('maxRent', maxRent.toString());
        if (bedrooms !== undefined) query.append('bedrooms', bedrooms.toString());
        if (bathrooms !== undefined) query.append('bathrooms', bathrooms.toString());
        if (availableBy) query.append('availableBy', availableBy);
        if (amenities?.length) query.append('amenities', amenities.join(','));
        if (propertyType) query.append('propertyType', propertyType.toUpperCase());
        if (status) query.append('status', denormalizeListingStatus(status));
      }

      const queryString = query.toString();
      const endpoint = `/properties${queryString ? `?${queryString}` : ''}`;
      const res = await fetchJson<any>(endpoint, { signal: requestOptions?.signal });

      return normalizePaginatedResponse(res, params?.limit ?? 12, normalizeProperty, params?.page ?? 1);
    },

    getCompatible: async (
      params?: PropertySearchParams,
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<Property>> => {
      const query = new URLSearchParams();

      if (params?.searchQuery) query.append('search', params.searchQuery);
      if (params?.page) query.append('page', params.page.toString());
      if (params?.limit) query.append('limit', params.limit.toString());
      if (params?.sortBy) query.append('sortBy', params.sortBy === 'rent' ? 'rentAmount' : params.sortBy);
      if (params?.sortOrder) query.append('sortOrder', params.sortOrder);

      if (params?.filters) {
        const { area, areas, city, district, minRent, maxRent, bedrooms, bathrooms, availableBy, amenities, propertyType, status } = params.filters;
        if (area) query.append('area', area);
        if (areas?.length) query.append('areas', areas.join(','));
        if (city) query.append('city', city);
        if (district) query.append('district', district);
        if (minRent !== undefined) query.append('minRent', minRent.toString());
        if (maxRent !== undefined) query.append('maxRent', maxRent.toString());
        if (bedrooms !== undefined) query.append('bedrooms', bedrooms.toString());
        if (bathrooms !== undefined) query.append('bathrooms', bathrooms.toString());
        if (availableBy) query.append('availableBy', availableBy);
        if (amenities?.length) query.append('amenities', amenities.join(','));
        if (propertyType) query.append('propertyType', propertyType.toUpperCase());
        if (status) query.append('status', denormalizeListingStatus(status));
      }

      const queryString = query.toString();
      const endpoint = `/properties/compatible${queryString ? `?${queryString}` : ''}`;
      const res = await fetchJson<any>(endpoint, { signal: requestOptions?.signal });

      return normalizePaginatedResponse(res, params?.limit ?? 12, normalizeProperty, params?.page ?? 1);
    },

    getById: async (id: string): Promise<Property & { isFavourited?: boolean }> => {
      const res = await fetchJson<any>(`/properties/${id}`);
      return {
        ...normalizeProperty(res),
        isFavourited: !!res.isFavourited,
      };
    },

    getMyProperties: async (
      params?: ListingStatus | { status?: ListingStatus; search?: string; page?: number; limit?: number },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<Property>> => {
      const normalized = typeof params === 'string' ? { status: params } : params;
      const query = new URLSearchParams();
      if (normalized?.status) query.set('status', denormalizeListingStatus(normalized.status));
      if (normalized?.search?.trim()) query.set('search', normalized.search.trim());
      if (normalized?.page) query.set('page', String(normalized.page));
      if (normalized?.limit) query.set('limit', String(normalized.limit));
      const qs = query.toString();
      const res = await fetchJson<any>(`/properties/landlord/mine${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(res, normalized?.limit ?? 12, normalizeProperty, normalized?.page ?? 1);
    },

    getAmenities: async (): Promise<Amenity[]> => {
      const res = await fetchJson<any[]>('/properties/amenities/list');
      return res.map((a) => ({
        id: a.id,
        name: a.name,
        slug: a.slug,
        icon: a.icon,
        category: a.category?.toLowerCase() || 'essential',
        isCustom: a.isCustom || false,
      }));
    },

    createCustomAmenity: async (data: { name: string; category: string }): Promise<Amenity> => {
      const res = await fetchJson<any>('/properties/amenities/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: data.name,
          category: data.category.toUpperCase(),
        }),
      });
      return {
        id: res.id,
        name: res.name,
        slug: res.slug,
        icon: res.icon,
        category: res.category?.toLowerCase() || 'essential',
        isCustom: res.isCustom || false,
      };
    },

    create: async (data: any): Promise<Property> => {
      const payload = {
        title: data.title,
        description: data.description,
        propertyType: data.propertyType?.toUpperCase(),
        rentAmount: Number(data.rentAmount ?? data.rent),
        depositAmount: serializeDepositAmount(data),
        bedrooms: Number(data.bedrooms),
        bathrooms: Number(data.bathrooms),
        areaSqft: data.areaSqft !== undefined ? data.areaSqft === null ? null : Number(data.areaSqft) : (data.size ? Number(data.size) : undefined),
        floor: data.floor,
        totalFloors: data.totalFloors,
        balconyCount: data.balconyCount,
        addressLine: data.addressLine || data.address,
        area: data.area,
        city: data.city || 'Dhaka',
        district: data.district || 'Dhaka',
        lat: data.lat,
        lng: data.lng,
        availableFrom: data.availableFrom || new Date().toISOString(),
        status: serializePropertyStatus(data.status) || 'DRAFT',
        amenityIds: data.amenityIds,
        photos: data.photos,
        allowedOccupation: data.allowedOccupation,
        allowedMaritalStatus: data.allowedMaritalStatus,
        allowedFamilyType: data.allowedFamilyType,
        maxOccupancy: data.maxOccupancy,
        minChildrenAge: data.minChildrenAge,
        maxChildrenAge: data.maxChildrenAge,
        allowInfants: data.allowInfants,
        allowToddlers: data.allowToddlers,
        allowSchoolAge: data.allowSchoolAge,
        allowTeens: data.allowTeens,
        allowPets: data.allowPets,
        allowSmoking: data.allowSmoking,
        strictReturnTime: data.strictReturnTime,
        minReturnTime: data.minReturnTime,
        quietHoursStart: data.quietHoursStart,
        quietHoursEnd: data.quietHoursEnd,
        preferredGender: data.preferredGender,
      };
      const res = await fetchJson<any>('/properties', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return normalizeProperty(res);
    },

    update: async (id: string, data: any): Promise<Property> => {
      const payload = {
        title: data.title,
        description: data.description,
        propertyType: data.propertyType?.toUpperCase(),
        rentAmount: data.rentAmount !== undefined ? Number(data.rentAmount) : (data.rent !== undefined ? Number(data.rent) : undefined),
        depositAmount: serializeDepositAmount(data),
        bedrooms: data.bedrooms ? Number(data.bedrooms) : undefined,
        bathrooms: data.bathrooms ? Number(data.bathrooms) : undefined,
        areaSqft: data.areaSqft !== undefined ? data.areaSqft === null ? null : Number(data.areaSqft) : (data.size !== undefined ? Number(data.size) : undefined),
        floor: data.floor,
        totalFloors: data.totalFloors,
        balconyCount: data.balconyCount,
        addressLine: data.addressLine || data.address,
        area: data.area,
        city: data.city,
        district: data.district,
        lat: data.lat,
        lng: data.lng,
        availableFrom: data.availableFrom,
        status: serializePropertyStatus(data.status),
        amenityIds: data.amenityIds,
        allowedOccupation: data.allowedOccupation,
        allowedMaritalStatus: data.allowedMaritalStatus,
        allowedFamilyType: data.allowedFamilyType,
        maxOccupancy: data.maxOccupancy,
        minChildrenAge: data.minChildrenAge,
        maxChildrenAge: data.maxChildrenAge,
        allowInfants: data.allowInfants,
        allowToddlers: data.allowToddlers,
        allowSchoolAge: data.allowSchoolAge,
        allowTeens: data.allowTeens,
        allowPets: data.allowPets,
        allowSmoking: data.allowSmoking,
        strictReturnTime: data.strictReturnTime,
        minReturnTime: data.minReturnTime,
        quietHoursStart: data.quietHoursStart,
        quietHoursEnd: data.quietHoursEnd,
        preferredGender: data.preferredGender,
      };
      const res = await fetchJson<any>(`/properties/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return normalizeProperty(res);
    },

    publish: async (id: string) => {
      return fetchJson<any>(`/properties/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'PUBLISHED' }),
      });
    },

    pause: async (id: string) => {
      return fetchJson<any>(`/properties/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'PAUSED' }),
      });
    },

    markRented: async (id: string) => {
      return fetchJson<any>(`/properties/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'RENTED' }),
      });
    },

    delete: async (id: string) => {
      return fetchJson<any>(`/properties/${id}`, { method: 'DELETE' });
    },
  },

  // Favourites
  favourites: {
    getMyFavourites: async (
      params?: { page?: number; limit?: number },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<Property>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.limit) query.set('limit', String(params.limit));
      const qs = query.toString();
      const res = await fetchJson<any>(`/me/favourites${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(
        res,
        params?.limit ?? 12,
        (f) => normalizeProperty(f.property ?? f),
        params?.page ?? 1,
      );
    },

    add: async (propertyId: string) => {
      return fetchJson<any>(`/me/favourites/${propertyId}`, { method: 'POST' });
    },

    remove: async (propertyId: string) => {
      return fetchJson<any>(`/me/favourites/${propertyId}`, { method: 'DELETE' });
    },
  },

  // Visits
  visits: {
    create: async (propertyId: string, data: { requestedDate: Date | string; requestedTime: string; message?: string; visitType?: string; guestCount?: number; contactPhone?: string }) => {
      return fetchJson<any>(`/properties/${propertyId}/visits`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (visitId: string, data: { requestedDate?: Date | string; requestedTime?: string; message?: string; visitType?: string; guestCount?: number; contactPhone?: string }) => {
      return fetchJson<any>(`/me/visits/${visitId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    getMyVisits: async (
      params?: { page?: number; limit?: number; status?: string; search?: string },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<VisitRequest>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.limit) query.set('limit', String(params.limit));
      if (params?.status && params.status !== 'all') query.set('status', params.status);
      if (params?.search?.trim()) query.set('search', params.search.trim());
      const qs = query.toString();
      const res = await fetchJson<any>(`/me/visits${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });

      return normalizePaginatedResponse(
        res,
        params?.limit ?? 12,
        (v): VisitRequest => {
          let normalizedStatus = v.status?.toLowerCase() || 'pending';
          if (normalizedStatus === 'requested') normalizedStatus = 'pending';
          if (normalizedStatus === 'confirmed') normalizedStatus = 'accepted';
          if (normalizedStatus === 'reschedule_proposed') normalizedStatus = 'pending';

          return {
            id: v.id,
            propertyId: v.propertyId,
            tenantId: v.tenantId,
            landlordId: v.property?.landlord?.id || v.property?.landlordId || '',
            requestedDate: new Date(v.requestedDate),
            requestedTime: v.requestedTime,
            status: normalizedStatus as VisitStatus,
            visitType: v.visitType,
            message: v.message,
            guestCount: v.guestCount,
            contactPhone: v.contactPhone,
            notes: v.message,
            tokenHoldAmount: v.tokenHoldAmount ? Number(v.tokenHoldAmount) : undefined,
            tokenHoldExpiresAt: v.tokenHoldExpiresAt ? new Date(v.tokenHoldExpiresAt) : undefined,
            tenantOtp: v.tenantOtp || undefined,
            landlordOtp: v.landlordOtp || undefined,
            landlordOtpVerifiedAt: v.landlordOtpVerifiedAt ? new Date(v.landlordOtpVerifiedAt) : undefined,
            tenantOtpVerifiedAt: v.tenantOtpVerifiedAt ? new Date(v.tenantOtpVerifiedAt) : undefined,
            visitVerifiedAt: v.visitVerifiedAt ? new Date(v.visitVerifiedAt) : undefined,
            property: v.property ? normalizeProperty(v.property) : undefined,
            createdAt: new Date(v.createdAt),
            updatedAt: new Date(v.updatedAt),
          };
        },
        params?.page ?? 1,
      );
    },

    getLandlordVisits: async (
      params: LandlordVisitQuery = {},
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<LandlordVisitRecord>> => {
      const requestedLimit = params.limit ?? params.pageSize ?? 25;
      const query = new URLSearchParams({
        page: String(params.page ?? 1),
        pageSize: String(requestedLimit),
      });
      if (params.search?.trim()) query.set('search', params.search.trim());
      if (params.status) query.set('status', params.status);
      if (params.propertyId) query.set('propertyId', params.propertyId);

      const res = await fetchJson<any>(`/landlord/visits?${query.toString()}`, {
        signal: requestOptions?.signal,
      });

      return normalizePaginatedResponse(
        res,
        requestedLimit,
        (v): LandlordVisitRecord => ({
          id: v.id,
          propertyId: v.propertyId,
          tenantId: v.tenantId,
          landlordId: v.property?.landlordId || '',
          tenant: v.tenant ? {
            id: v.tenant.id,
            name: v.tenant.fullName || 'Prospective Tenant',
            avatarUrl: v.tenant.avatarUrl || undefined,
            tenantInfo: v.tenant.tenantProfile ? {
              occupation: v.tenant.tenantProfile.occupation || undefined,
              householdSize: v.tenant.tenantProfile.householdSize || undefined,
              hasPets: v.tenant.tenantProfile.hasPets,
              petType: v.tenant.tenantProfile.petType || undefined,
              smokingStatus: v.tenant.tenantProfile.smokingStatus || undefined,
              budgetMin: v.tenant.tenantProfile.budgetMin != null ? Number(v.tenant.tenantProfile.budgetMin) : undefined,
              budgetMax: v.tenant.tenantProfile.budgetMax != null ? Number(v.tenant.tenantProfile.budgetMax) : undefined,
              bio: v.tenant.tenantProfile.bio || undefined,
              fullProfileShared: v.tenant.tenantProfile.fullProfileShared === true,
              maritalStatus: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.maritalStatus || undefined : undefined,
              hasChildren: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.hasChildren : undefined,
              childrenCount: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.childrenCount ?? undefined : undefined,
              youngestChildAge: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.youngestChildAge ?? undefined : undefined,
              oldestChildAge: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.oldestChildAge ?? undefined : undefined,
              returnTimePreference: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.returnTimePreference || undefined : undefined,
              gender: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.gender || undefined : undefined,
              religion: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.religion || undefined : undefined,
              nationality: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.nationality || undefined : undefined,
              homeDistrict: v.tenant.tenantProfile.fullProfileShared === true ? v.tenant.tenantProfile.homeDistrict || undefined : undefined,
            } : undefined,
          } : undefined,
          propertyTitle: v.property?.title || 'Rental Property',
          property: v.property ? normalizeProperty(v.property) : undefined,
          requestedDate: new Date(v.requestedDate),
          requestedTime: v.requestedTime,
          status: v.status?.toLowerCase() || 'pending',
          visitType: v.visitType,
          guestCount: v.guestCount,
          notes: v.message,
          tokenHoldAmount: v.tokenHoldAmount ? Number(v.tokenHoldAmount) : undefined,
          tokenHoldExpiresAt: v.tokenHoldExpiresAt ? new Date(v.tokenHoldExpiresAt) : undefined,
          tenantOtp: v.tenantOtp || undefined,
          landlordOtp: v.landlordOtp || undefined,
          landlordOtpVerifiedAt: v.landlordOtpVerifiedAt ? new Date(v.landlordOtpVerifiedAt) : undefined,
          tenantOtpVerifiedAt: v.tenantOtpVerifiedAt ? new Date(v.tenantOtpVerifiedAt) : undefined,
          visitVerifiedAt: v.visitVerifiedAt ? new Date(v.visitVerifiedAt) : undefined,
          createdAt: new Date(v.createdAt),
          updatedAt: new Date(v.updatedAt),
        }),
        params.page ?? 1,
      );
    },

    updateStatus: async (visitId: string, status: string) => {
      return fetchJson<any>(`/visits/${visitId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: status.toUpperCase() }),
      });
    },

    generateOtp: async (visitId: string, data: { role: 'landlord' | 'tenant' }) => {
      return fetchJson<{ otp: string; expiresAt: number }>(`/visits/${visitId}/generate-otp`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    verifyOtp: async (visitId: string, data: { role: 'landlord' | 'tenant'; otp: string }) => {
      return fetchJson<any>(`/visits/${visitId}/verify-otp`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    completeVisit: async (visitId: string) => {
      return fetchJson<any>(`/visits/${visitId}/complete`, {
        method: 'POST',
      });
    },

    initiateTokenHold: async (visitId: string, amount: number) => {
      return fetchJson<any>(`/visits/${visitId}/token-hold`, {
        method: 'POST',
        body: JSON.stringify({ amount }),
      });
    },

    lockProperty: async (visitId: string) => {
      return fetchJson<any>(`/visits/${visitId}/lock-property`, {
        method: 'POST',
      });
    },
  },

  // Rental Applications
  applications: {
    create: async (propertyId: string, data: { coverNote?: string; moveInDate?: Date | string; proposedRent?: number; verifiedVisitId?: string }) => {
      return fetchJson<any>(`/properties/${propertyId}/applications`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    update: async (applicationId: string, data: { coverNote?: string; moveInDate?: Date | string; proposedRent?: number; verifiedVisitId?: string }) => {
      return fetchJson<any>(`/me/applications/${applicationId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    getMyApplications: async (
      params?: { page?: number; limit?: number; status?: string; search?: string },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<RentalApplication>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.limit) query.set('limit', String(params.limit));
      if (params?.status && params.status !== 'all') query.set('status', params.status);
      if (params?.search?.trim()) query.set('search', params.search.trim());
      const qs = query.toString();
      const res = await fetchJson<any>(`/me/applications${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(
        res,
        params?.limit ?? 12,
        (app): RentalApplication => ({
          id: app.id,
          propertyId: app.propertyId,
          tenantId: app.tenantId,
          landlordId: app.property?.landlord?.id || app.property?.landlordId || '',
          status: app.status?.toLowerCase() || 'pending',
          coverNote: app.coverNote,
          coverLetter: app.coverNote,
          moveInDate: app.moveInDate ? new Date(app.moveInDate) : undefined,
          proposedRent: app.proposedRent ? Number(app.proposedRent) : undefined,
          verifiedVisitId: app.verifiedVisitId,
          property: app.property ? normalizeProperty(app.property) : undefined,
          createdAt: new Date(app.createdAt),
          updatedAt: new Date(app.updatedAt),
        }),
        params?.page ?? 1,
      );
    },

    getLandlordApplications: async (
      params:
        | string
        | { propertyId?: string; page?: number; pageSize?: number; limit?: number; search?: string; status?: string } = {},
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<any>> => {
      const normalized = typeof params === 'string' ? { propertyId: params } : params;
      const requestedLimit = normalized.limit ?? normalized.pageSize ?? 25;
      const query = new URLSearchParams({
        page: String(normalized.page ?? 1),
        pageSize: String(requestedLimit),
      });
      if (normalized.propertyId) query.set('propertyId', normalized.propertyId);
      if (normalized.search?.trim()) query.set('search', normalized.search.trim());
      if (normalized.status && normalized.status !== 'all') query.set('status', normalized.status);
      const res = await fetchJson<any>(`/landlord/applications?${query.toString()}`, {
        signal: requestOptions?.signal,
      });

      return normalizePaginatedResponse(
        res,
        requestedLimit,
        (app: any) => ({
          id: app.id,
          propertyId: app.propertyId,
          tenantId: app.tenantId,
          tenantName: app.tenant?.fullName || 'Applicant',
          tenantEmail: app.tenant?.email,
          tenantPhone: app.tenant?.phone,
          tenantOccupation: app.tenant?.tenantProfile?.occupation,
          tenantAvatarUrl: app.tenant?.avatarUrl,
          tenantProfile: app.tenant?.tenantProfile,
          propertyTitle: app.property?.title || 'Rental Property',
          property: app.property ? normalizeProperty(app.property) : undefined,
          status: app.status?.toLowerCase() || 'pending',
          coverLetter: app.coverNote,
          coverNote: app.coverNote,
          moveInDate: app.moveInDate ? new Date(app.moveInDate) : undefined,
          proposedRent: app.proposedRent ? Number(app.proposedRent) : undefined,
          verifiedVisitId: app.verifiedVisitId,
          createdAt: new Date(app.createdAt),
        }),
        normalized.page ?? 1,
      );
    },

    updateStatus: async (applicationId: string, status: string) => {
      return fetchJson<any>(`/applications/${applicationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: status.toUpperCase() }),
      });
    },
  },

  // User Documents (Profile Documents)
  userDocuments: {
    createUploadIntent: async (documentType: string, fileName: string, fileSize: string, mimeType: string) => {
      const query = new URLSearchParams({
        documentType,
        fileName,
        fileSize,
        mimeType,
      });
      return fetchJson<{
        uploadId: string;
        uploadUrl: string;
        storageKey: string;
        publicUrl: string;
        expiresAt: string;
      }>(`/me/documents/upload-intent?${query}`, {
        method: 'POST',
      });
    },

    completeUpload: async (data: { documentType: string; fileName: string; storageKey: string; fileSize: string; mimeType: string }) => {
      return fetchJson<any>(`/me/documents/complete`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    getMyDocuments: async () => {
      return fetchJson<any[]>(`/me/documents`);
    },

    getUserDocuments: async (userId: string) => {
      return fetchJson<any[]>(`/me/documents/${userId}`);
    },

    deleteDocument: async (documentId: string) => {
      return fetchJson<any>(`/me/documents/${documentId}`, {
        method: 'DELETE',
      });
    },
  },

  // Notifications
  notifications: {
    getNotifications: async (
      params?: boolean | { unreadOnly?: boolean; category?: string; page?: number; limit?: number; role?: string },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<AppNotification>> => {
      const normalized = typeof params === 'boolean' ? { unreadOnly: params } : params;
      const query = new URLSearchParams();
      if (normalized?.unreadOnly) query.set('unreadOnly', 'true');
      if (normalized?.category && normalized.category !== 'all') query.set('category', normalized.category);
      if (normalized?.page) query.set('page', String(normalized.page));
      if (normalized?.limit) query.set('limit', String(normalized.limit));
      if (normalized?.role) query.set('role', normalized.role);
      const qs = query.toString();
      const res = await fetchJson<any>(`/notifications${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      }, 3, 1000, true);
      return normalizePaginatedResponse(
        res,
        normalized?.limit ?? 20,
        (n): AppNotification => ({
          id: n.id,
          type: (n.type?.toLowerCase() || 'system') as AppNotification['type'],
          title: n.title,
          message: n.message,
          data: n.data,
          isRead: n.isRead,
          createdAt: new Date(n.createdAt),
        }),
        normalized?.page ?? 1,
      );
    },

    getUnreadCount: async (role?: string): Promise<number> => {
      const query = new URLSearchParams();
      if (role) query.set('role', role);
      const qs = query.toString();
      const res = await fetchJson<{ count: number }>(`/notifications/unread-count${qs ? `?${qs}` : ''}`, {}, 3, 1000, true);
      return res?.count || 0;
    },

    markAsRead: async (notificationId: string) => {
      return fetchJson<any>(`/notifications/${notificationId}/read`, {
        method: 'PATCH',
      });
    },

    markAllAsRead: async () => {
      return fetchJson<any>('/notifications/read-all', {
        method: 'PATCH',
      });
    },

    deleteNotification: async (notificationId: string) => {
      return fetchJson<any>(`/notifications/${notificationId}`, {
        method: 'DELETE',
      });
    },
  },

  // Payments
  payments: {
    initiate: async (applicationId: string, data: { paymentType: string }) => {
      return fetchJson<{
        clientSecret: string;
        amount: number;
        currency: string;
        paymentId: string;
      }>('/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({ applicationId, paymentType: data.paymentType }),
      });
    },

    confirm: async (paymentId: string) => {
      return fetchJson<any>(`/payments/${paymentId}/confirm`, {
        method: 'POST',
      });
    },

    getByApplication: async (applicationId: string) => {
      return fetchJson<any[]>(`/payments/application/${applicationId}`);
    },

    getById: async (paymentId: string) => {
      return fetchJson<any>(`/payments/${paymentId}`);
    },

    initiateBookingDeposit: async (visitId: string, amount: number) => {
      return fetchJson<{
        clientSecret: string;
        amount: number;
        currency: string;
        paymentId: string;
      }>('/payments/booking-deposit', {
        method: 'POST',
        body: JSON.stringify({ visitId, amount }),
      });
    },
  },

  // Escrow
  escrow: {
    getStatus: async (paymentId: string) => {
      return fetchJson<any>(`/escrow/payment/${paymentId}`);
    },

    getByApplication: async (applicationId: string) => {
      return fetchJson<any[]>(`/escrow/application/${applicationId}`);
    },

    getHeld: async () => {
      return fetchJson<any[]>('/escrow/held');
    },

    release: async (paymentId: string, data: { releaseReason?: string }) => {
      return fetchJson<any>('/escrow/release', {
        method: 'POST',
        body: JSON.stringify({ paymentId, ...data }),
      });
    },

    refund: async (paymentId: string, data: { refundReason?: string }) => {
      return fetchJson<any>('/escrow/refund', {
        method: 'POST',
        body: JSON.stringify({ paymentId, ...data }),
      });
    },

    dispute: async (paymentId: string, data: { disputeReason: string }) => {
      return fetchJson<any>('/escrow/dispute', {
        method: 'POST',
        body: JSON.stringify({ paymentId, ...data }),
      });
    },

    resolve: async (paymentId: string, data: { resolution: 'release' | 'refund' | 'split'; splitPercentage?: number }) => {
      return fetchJson<any>(`/escrow/resolve/${paymentId}`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  },

  // Lease Agreements
  leaseAgreements: {
    create: async (data: { applicationId: string; startDate: Date | string; endDate: Date | string; terms?: string }) => {
      return fetchJson<any>('/lease-agreements', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    generatePdf: async (leaseId: string) => {
      return fetchJson<{ pdfUrl: string }>(`/lease-agreements/${leaseId}/generate-pdf`, {
        method: 'POST',
      });
    },

    update: async (leaseId: string, data: { status?: string; landlordSignatureData?: string; tenantSignatureData?: string }) => {
      return fetchJson<any>(`/lease-agreements/${leaseId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    getById: async (leaseId: string) => {
      return fetchJson<any>(`/lease-agreements/${leaseId}`);
    },

    getByApplication: async (applicationId: string) => {
      return fetchJson<any>(`/lease-agreements/application/${applicationId}`);
    },
  },

  // Police Verification
  policeVerification: {
    generate: async (data: { tenantId: string; propertyId: string; applicationId?: string }) => {
      return fetchJson<any>('/police-verification/generate', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    getAll: async () => {
      return fetchJson<any[]>('/police-verification');
    },

    getById: async (id: string) => {
      return fetchJson<any>(`/police-verification/${id}`);
    },

    downloadPdf: async (id: string) => {
      const response = await fetch(`${API_BASE_URL}/police-verification/${id}/pdf`, {
        headers: {
          Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('accessToken') : ''}`,
        },
      });
      if (!response.ok) throw new Error('Failed to download PDF');
      return response.blob();
    },

    submit: async (id: string) => {
      return fetchJson<any>(`/police-verification/${id}/submit`, {
        method: 'POST',
      });
    },

    verify: async (id: string) => {
      return fetchJson<any>(`/police-verification/${id}/verify`, {
        method: 'POST',
      });
    },
  },

  // Rent Ledger
  rentLedger: {
    // Rent Payments
    createRentPayment: async (data: {
      propertyId: string;
      tenantId: string;
      amount: number;
      paymentDate: Date | string;
      dueDate: Date | string;
      paymentMethod?: string;
      transactionId?: string;
      notes?: string;
    }) => {
      return fetchJson<any>('/rent-ledger/rent-payments', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    getRentPayments: async (
      params?: { page?: number; limit?: number; status?: string; propertyId?: string },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<any>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.limit) query.set('limit', String(params.limit));
      if (params?.status && params.status !== 'all') query.set('status', params.status.toUpperCase());
      if (params?.propertyId) query.set('propertyId', params.propertyId);
      const qs = query.toString();
      const res = await fetchJson<any>(`/rent-ledger/rent-payments${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(res, params?.limit ?? 20, (item) => item, params?.page ?? 1);
    },

    getRentPaymentById: async (id: string) => {
      return fetchJson<any>(`/rent-ledger/rent-payments/${id}`);
    },

    updateRentPayment: async (id: string, data: {
      status?: string;
      paymentMethod?: string;
      transactionId?: string;
      notes?: string;
    }) => {
      return fetchJson<any>(`/rent-ledger/rent-payments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteRentPayment: async (id: string) => {
      return fetchJson<any>(`/rent-ledger/rent-payments/${id}`, {
        method: 'DELETE',
      });
    },

    // Utility Charges
    createUtilityCharge: async (data: {
      propertyId: string;
      tenantId: string;
      chargeType: string;
      amount: number;
      billingMonth: string;
      dueDate: Date | string;
      paymentMethod?: string;
      transactionId?: string;
      notes?: string;
    }) => {
      return fetchJson<any>('/rent-ledger/utility-charges', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    getUtilityCharges: async (
      params?: { page?: number; limit?: number; status?: string; propertyId?: string; chargeType?: string },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<any>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.limit) query.set('limit', String(params.limit));
      if (params?.status && params.status !== 'all') query.set('status', params.status.toUpperCase());
      if (params?.propertyId) query.set('propertyId', params.propertyId);
      if (params?.chargeType && params.chargeType !== 'all') query.set('chargeType', params.chargeType.toUpperCase());
      const qs = query.toString();
      const res = await fetchJson<any>(`/rent-ledger/utility-charges${qs ? `?${qs}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(res, params?.limit ?? 20, (item) => item, params?.page ?? 1);
    },

    getUtilityChargeById: async (id: string) => {
      return fetchJson<any>(`/rent-ledger/utility-charges/${id}`);
    },

    updateUtilityCharge: async (id: string, data: {
      status?: string;
      paymentMethod?: string;
      transactionId?: string;
      notes?: string;
    }) => {
      return fetchJson<any>(`/rent-ledger/utility-charges/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },

    deleteUtilityCharge: async (id: string) => {
      return fetchJson<any>(`/rent-ledger/utility-charges/${id}`, {
        method: 'DELETE',
      });
    },

    // Summary
    getSummary: async () => {
      return fetchJson<any>('/rent-ledger/summary');
    },
  },

  // Public endpoints (no authentication required)
  public: {
    getStats: async () => {
      return fetchJson<{
        totalProperties: number;
        totalLandlords: number;
        totalTenants: number;
        successRate: number;
      }>('/public/stats');
    },

    getPopularAreas: async () => {
      return fetchJson<{ name: string; count: number }[]>('/public/popular-areas');
    },
  },

  // Admin Console & Governance
  admin: {
    getMetrics: async () => {
      return fetchJson<{
        properties: { total: number; published: number; paused: number; rented: number };
        users: { total: number; tenants: number; landlords: number; admins: number };
        visits: { total: number; pending: number };
        applications: { total: number; submitted: number };
      }>('/admin/metrics');
    },

    getProperties: async (
      params?: { search?: string; status?: string; propertyType?: string; page?: number; limit?: number },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<Property>> => {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.status && params.status !== 'all') {
        query.append('status', denormalizeListingStatus(params.status as ListingStatus));
      }
      if (params?.propertyType && params.propertyType !== 'all') {
        query.append('propertyType', params.propertyType.toUpperCase());
      }
      if (params?.page) query.append('page', String(params.page));
      if (params?.limit) query.append('limit', String(params.limit));
      const q = query.toString();
      const res = await fetchJson<any>(`/admin/properties${q ? `?${q}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(res, params?.limit ?? 20, normalizeProperty, params?.page ?? 1);
    },

    updatePropertyStatus: async (id: string, status: ListingStatus) => {
      return fetchJson<any>(`/admin/properties/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: denormalizeListingStatus(status) }),
      });
    },

    getUsers: async (
      params?: { search?: string; role?: string; status?: string; page?: number; limit?: number },
      requestOptions?: { signal?: AbortSignal },
    ): Promise<PaginatedResponse<User>> => {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.role && params.role !== 'all') query.append('role', params.role.toUpperCase());
      if (params?.status && params.status !== 'all') query.append('status', params.status.toUpperCase());
      if (params?.page) query.append('page', String(params.page));
      if (params?.limit) query.append('limit', String(params.limit));
      const q = query.toString();
      const res = await fetchJson<any>(`/admin/users${q ? `?${q}` : ''}`, {
        signal: requestOptions?.signal,
      });
      return normalizePaginatedResponse(res, params?.limit ?? 20, normalizeUser, params?.page ?? 1);
    },

    updateUserStatus: async (id: string, status: 'ACTIVE' | 'SUSPENDED') => {
      return fetchJson<any>(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },

    updateUserRole: async (id: string, role: string) => {
      return fetchJson<any>(`/admin/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
    },

    getPermissions: async () => {
      return fetchJson<any[]>('/admin/permissions');
    },

    createPermission: async (name: string, description?: string, category?: string) => {
      return fetchJson<any>('/admin/permissions', {
        method: 'POST',
        body: JSON.stringify({ name, description, category }),
      });
    },

    getRoles: async () => {
      return fetchJson<any[]>('/admin/roles');
    },

    updateRolePermissions: async (roleId: string, permissionIds: string[]) => {
      return fetchJson<any>(`/admin/roles/${roleId}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissionIds }),
      });
    },

    createRole: async (name: string, displayName: string, description?: string, permissionIds?: string[]) => {
      return fetchJson<any>('/admin/roles', {
        method: 'POST',
        body: JSON.stringify({ name, displayName, description, permissionIds }),
      });
    },

    updateRole: async (id: string, displayName?: string, description?: string) => {
      return fetchJson<any>(`/admin/roles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ displayName, description }),
      });
    },

    deleteRole: async (id: string) => {
      return fetchJson<any>(`/admin/roles/${id}`, {
        method: 'DELETE',
      });
    },

    removeUserRole: async (userId: string, roleId: string) => {
      return fetchJson<any>(`/admin/users/${userId}/roles/${roleId}`, {
        method: 'DELETE',
      });
    },

    createUser: async (email: string, fullName: string, phone?: string, role?: string) => {
      return fetchJson<any>('/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, fullName, phone, role }),
      });
    },

    resetUserPassword: async (userId: string) => {
      return fetchJson<any>(`/admin/users/${userId}/reset-password`, {
        method: 'POST',
      });
    },
  },

  // File Uploads
  uploads: {
    createIntent: async (type: 'property_photo' | 'profile_photo', propertyId?: string, mimeType?: string, fileSize?: string) => {
      const body: any = { type };
      if (propertyId) body.propertyId = propertyId;
      if (mimeType) body.mimeType = mimeType;
      if (fileSize) body.fileSize = fileSize;

      return fetchJson<{
        uploadId: string;
        uploadUrl: string;
        storageKey: string;
        publicUrl: string;
        expiresAt: string;
      }>('/uploads/intent', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },

    completeUpload: async (propertyId: string, storageKey: string, caption?: string, isPrimary?: boolean, sortIndex?: number) => {
      const body: any = { propertyId, storageKey };
      if (caption) body.caption = caption;
      if (isPrimary !== undefined) body.isPrimary = isPrimary;
      if (sortIndex !== undefined) body.sortIndex = sortIndex;

      return fetchJson('/uploads/complete', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },

    completeProfileUpload: async (storageKey: string) => {
      return fetchJson<{ publicUrl: string }>('/uploads/complete-profile', {
        method: 'POST',
        body: JSON.stringify({ storageKey }),
      });
    },

    deletePropertyPhoto: async (propertyId: string, photoId: string) => {
      return fetchJson(`/uploads/properties/${propertyId}/photos/${photoId}`, {
        method: 'DELETE',
      });
    },
  },
};
