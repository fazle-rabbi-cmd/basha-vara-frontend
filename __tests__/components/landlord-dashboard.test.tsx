import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LandlordDashboardPage from '@/app/landlord/dashboard/page';

let mockVisits: any[] = [];
let mockApplications: any[] = [];
let mockProperties: any[] = [];
let mockVisitsError: string | null = null;
let mockApplicationsError: string | null = null;
const mockFetchVisits = vi.fn(async () => mockVisits);
const mockFetchApplications = vi.fn(async () => mockApplications);

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'landlord-1', name: 'Karim Rahman' },
  }),
}));

vi.mock('@/components/features/messaging/chat-widget-context', () => ({
  ChatWidgetProvider: ({ children }: { children: React.ReactNode }) => children,
  useChatWidget: () => ({
    isOpen: false,
    openChat: vi.fn(),
    closeChat: vi.fn(),
    unreadCount: 0,
  }),
}));

vi.mock('@/features/visits/visit-service', () => ({
  useVisits: () => ({
    visits: mockVisits,
    fetchVisits: mockFetchVisits,
    error: mockVisitsError,
    isLoading: false,
  }),
}));

vi.mock('@/features/applications/application-service', () => ({
  useApplications: () => ({
    applications: mockApplications,
    fetchApplications: mockFetchApplications,
    error: mockApplicationsError,
    isLoading: false,
  }),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    properties: {
      getMyProperties: vi.fn(async () => ({ data: mockProperties })),
    },
  },
}));

vi.mock('@/lib/app-mutation-events', () => ({
  subscribeToApiMutations: () => () => undefined,
}));

vi.mock('@/components/shared/toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/i18n', () => ({
  useTranslations: () => ({
    common: {
      landlord: {
        dashboard: 'Landlord Dashboard',
        dashboardSubtitle: 'Manage your rental portfolio',
        totalProperties: 'Total Properties',
        availableUnits: 'Available Units',
        visitRequests: 'Visit Requests',
        applications: 'Applications',
        recentVisitRequests: 'Recent Visit Requests',
        recentApplications: 'Recent Applications',
        noVisitRequests: 'No visit requests yet',
        noApplications: 'No applications yet',
      },
      dashboard: { viewAll: 'View all' },
    },
  }),
}));

describe('LandlordDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVisits = [];
    mockApplications = [];
    mockProperties = [];
    mockVisitsError = null;
    mockApplicationsError = null;
  });

  it('renders recent hydrated records and portfolio metrics', async () => {
    mockProperties = [{ id: 'property-1', status: 'available' }];
    mockVisits = [{
      id: 'visit-1',
      propertyId: 'property-1',
      status: 'pending',
      requestedDate: new Date('2026-12-20'),
      requestedTime: '14:00',
      property: { title: 'Mirpur Family Home', address: 'Mirpur, Dhaka' },
    }];
    mockApplications = [{
      id: 'application-1',
      propertyId: 'property-1',
      status: 'submitted',
      createdAt: new Date('2026-12-10'),
      property: { title: 'Mirpur Family Home', address: 'Mirpur, Dhaka' },
    }];

    render(<LandlordDashboardPage />);

    expect((await screen.findAllByText('Mirpur Family Home')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Landlord Dashboard')).toBeInTheDocument();
  });

  it('shows a retry state when visit data fails', async () => {
    mockVisitsError = 'Failed to load visits';

    render(<LandlordDashboardPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load visits');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(mockFetchVisits).toHaveBeenCalled();
      expect(mockFetchApplications).toHaveBeenCalled();
    });
  });
});
