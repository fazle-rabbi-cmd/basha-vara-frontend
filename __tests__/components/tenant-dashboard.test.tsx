import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TenantDashboardPage from '@/app/tenant/dashboard/page';

let mockVisits: any[] = [];
let mockApplications: any[] = [];
let mockVisitsError: string | null = null;
let mockApplicationsError: string | null = null;
const mockFetchVisits = vi.fn(async () => mockVisits);
const mockFetchApplications = vi.fn(async () => mockApplications);

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'tenant-1', name: 'Nadia Rahman' },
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

vi.mock('@/features/favourites/favourite-context', () => ({
  useFavourites: () => ({
    favourites: [],
    isLoading: false,
  }),
}));

vi.mock('@/i18n', () => ({
  useTranslations: () => ({
    common: {
      dashboard: {
        welcome: 'Welcome',
        recentVisits: 'Recent Visit Requests',
        recentApplications: 'Recent Applications',
        applications: 'Applications',
        noVisits: 'No visits yet',
        noApplications: 'No applications yet',
        viewAll: 'View all',
        readyToFind: 'Ready to find a home?',
        browseProperties: 'Browse available properties',
      },
      nav: {
        saved: 'Saved',
        visitRequests: 'Visit Requests',
        applications: 'Applications',
        browse: 'Browse',
      },
    },
  }),
}));

describe('TenantDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVisits = [];
    mockApplications = [];
    mockVisitsError = null;
    mockApplicationsError = null;
  });

  it('renders recent records from hydrated visit and application data', async () => {
    mockVisits = [{
      id: 'visit-1',
      propertyId: 'property-1',
      status: 'pending',
      requestedDate: new Date('2026-12-20'),
      requestedTime: '14:00',
      property: { title: 'Uttara Family Apartment', address: 'Uttara, Dhaka' },
    }];
    mockApplications = [{
      id: 'application-1',
      propertyId: 'property-2',
      status: 'submitted',
      createdAt: new Date('2026-12-10'),
      property: { title: 'Dhanmondi Studio', address: 'Dhanmondi, Dhaka' },
    }];

    render(<TenantDashboardPage />);

    expect(await screen.findByText('Uttara Family Apartment')).toBeInTheDocument();
    expect(screen.getByText('Dhanmondi Studio')).toBeInTheDocument();
  });

  it('shows a retry state when dashboard data fails', async () => {
    mockVisitsError = 'Failed to load visits';

    render(<TenantDashboardPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load visits');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(mockFetchVisits).toHaveBeenCalled();
      expect(mockFetchApplications).toHaveBeenCalled();
    });
  });
});
