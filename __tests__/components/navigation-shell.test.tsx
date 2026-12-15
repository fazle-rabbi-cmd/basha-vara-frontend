import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DashboardSidebar } from '@/components/layout/dashboard-sidebar';
import { DashboardHeader } from '@/components/layout/dashboard-header';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { UserAccountMenu } from '@/components/layout/user-account-menu';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';

const mockPush = vi.fn();
const mockLogout = vi.fn().mockResolvedValue(undefined);
const mockOpenInbox = vi.fn();
const mockToggleLocale = vi.fn();
const mockToggleTheme = vi.fn();

let mockPathname = '/landlord/dashboard';
let mockUser: any = {
  id: 'u1',
  name: 'Nadia Rahman',
  email: 'nadia@example.com',
  role: 'landlord',
  roles: ['landlord', 'tenant'],
};
let mockIsAuthenticated = true;

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: mockUser,
    isAuthenticated: mockIsAuthenticated,
    isLoading: false,
    logout: mockLogout,
  }),
}));

vi.mock('@/components/shared/language-provider', () => ({
  useLocale: () => ({
    locale: 'en',
    toggleLocale: mockToggleLocale,
  }),
}));

vi.mock('@/lib/platform/platform-context', () => ({
  usePlatform: () => ({
    triggerHaptic: vi.fn(),
  }),
}));

vi.mock('@/components/shared/theme-provider', () => ({
  useTheme: () => ({
    theme: 'light',
    toggleTheme: mockToggleTheme,
  }),
}));

vi.mock('@/components/features/messaging/chat-widget-context', () => ({
  useChatWidget: () => ({
    openChat: vi.fn(),
    openInbox: mockOpenInbox,
    unreadCount: 3,
    setUnreadCount: vi.fn(),
  }),
}));

vi.mock('@/components/layout/notification-dropdown', () => ({
  NotificationDropdown: () => <button type="button" aria-label="Notifications mock">Bell</button>,
}));

describe('Navigation and application shell components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = '/landlord/dashboard';
    mockIsAuthenticated = true;
    mockUser = {
      id: 'u1',
      name: 'Nadia Rahman',
      email: 'nadia@example.com',
      role: 'landlord',
      roles: ['landlord', 'tenant'],
    };
  });

  describe('DashboardSidebar', () => {
    it('renders sectioned workspace links, active state, workspace switcher, and nested submenu', () => {
      const onToggleCollapse = vi.fn();
      const onMobileClose = vi.fn();

      render(
        <DashboardSidebar
          isCollapsed={false}
          onToggleCollapse={onToggleCollapse}
          isMobileOpen={false}
          onMobileClose={onMobileClose}
          unreadNotificationsCount={4}
        />,
      );

      expect(screen.getAllByText('Workspace').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Marketplace').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Account').length).toBeGreaterThan(0);

      const overviewLinks = screen.getAllByRole('link', { name: 'Overview' });
      expect(overviewLinks[0]).toHaveAttribute('aria-current', 'page');

      expect(screen.getAllByText('4').length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
      expect(onToggleCollapse).toHaveBeenCalledTimes(1);

      const toggleSubmenuButtons = screen.getAllByRole('button', { name: 'Toggle Settings submenu' });
      fireEvent.click(toggleSubmenuButtons[0]);
      expect(screen.getAllByRole('link', { name: 'Contact Privacy' }).length).toBeGreaterThan(0);
    });

    it('renders tooltips in collapsed mode and closes mobile drawer on Escape', () => {
      const onMobileClose = vi.fn();
      render(
        <DashboardSidebar
          isCollapsed={true}
          onToggleCollapse={vi.fn()}
          isMobileOpen={true}
          onMobileClose={onMobileClose}
        />,
      );

      expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
      expect(screen.getAllByRole('tooltip').length).toBeGreaterThan(0);

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(onMobileClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('UserAccountMenu', () => {
    it('opens account menu, switches workspace options, dismisses on Escape, and signs out', async () => {
      render(<UserAccountMenu showWorkspaceLink showPreferencesInMenu />);

      const trigger = screen.getByRole('button', { name: 'Open account menu' });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('nadia@example.com')).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Tenant/ })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Settings/i })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: /Notifications/i })).not.toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(trigger);
      fireEvent.click(screen.getByRole('menuitem', { name: /Sign Out/i }));
      expect(mockLogout).toHaveBeenCalledTimes(1);
    });
  });

  describe('MobileBottomNav', () => {
    it('renders moderator-specific routes and does not expose tenant saved or visit links', () => {
      mockPathname = '/moderator/dashboard';
      mockUser = {
        id: 'm1',
        name: 'Moderator User',
        email: 'moderator@example.com',
        role: 'moderator',
        roles: ['moderator'],
      };

      render(<MobileBottomNav />);

      expect(screen.getByRole('link', { name: 'Moderate' })).toHaveAttribute('href', '/moderator/properties');
      expect(screen.getByRole('link', { name: 'Alerts' })).toHaveAttribute('href', '/notifications');
      expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/moderator/dashboard');
      expect(screen.queryByRole('link', { name: 'Saved' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Visits' })).not.toBeInTheDocument();
    });

    it('normalizes super-admin users to admin routes', () => {
      mockPathname = '/admin/dashboard';
      mockUser = {
        id: 'a1',
        name: 'Super Admin',
        email: 'admin@example.com',
        role: 'super_admin',
        roles: ['super_admin', 'admin'],
      };

      render(<MobileBottomNav />);

      expect(screen.getByRole('link', { name: 'Properties' })).toHaveAttribute('href', '/admin/properties');
      expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('href', '/admin/users');
      expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/admin/dashboard');
    });
  });

  describe('DashboardHeader and PublicNavbar', () => {
    it('renders breadcrumbs, unread chat count, language toggle, and mobile trigger in DashboardHeader', () => {
      mockPathname = '/landlord/rent-ledger';
      const onMobileMenuOpen = vi.fn();
      render(<DashboardHeader onMobileMenuOpen={onMobileMenuOpen} />);

      expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
      expect(screen.getAllByText('Rent Ledger').length).toBeGreaterThan(0);
      expect(screen.getByText('3')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
      expect(onMobileMenuOpen).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
      expect(mockToggleLocale).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Open account menu' })).not.toBeInTheDocument();
    });

    it('renders PublicNavbar for guests and language toggle cleanly', () => {
      mockPathname = '/properties';
      mockIsAuthenticated = false;
      mockUser = null;

      render(<PublicNavbar />);

      const browseLinks = screen.getAllByRole('link', { name: 'Explore Homes' });
      expect(browseLinks[0]).toHaveAttribute('aria-current', 'page');
      expect(screen.getAllByRole('link', { name: 'Sign In' }).length).toBeGreaterThan(0);

      const langButtons = screen.getAllByRole('button', { name: 'Toggle language' });
      expect(langButtons.length).toBeGreaterThanOrEqual(1);
      fireEvent.click(langButtons[0]);
      expect(mockToggleLocale).toHaveBeenCalledTimes(1);
    });
  });
});
