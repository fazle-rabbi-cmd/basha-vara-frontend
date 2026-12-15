import {
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Compass,
  CreditCard,
  FileText,
  Heart,
  HelpCircle,
  Home,
  LayoutDashboard,
  Lock,
  MapPin,
  PlusCircle,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { User, UserRole } from '@/types';

export type WorkspaceRole = 'tenant' | 'landlord' | 'moderator' | 'admin';

export interface NavSubItem {
  id: string;
  href: string;
  label: string;
  labelKey?: string;
  icon?: LucideIcon;
  exact?: boolean;
}

export interface NavItem {
  id?: string;
  href: string;
  label: string;
  labelKey?: string;
  icon: LucideIcon;
  badge?: number;
  badgeKey?: 'unreadNotifications' | 'unreadMessages';
  exact?: boolean;
  children?: NavSubItem[];
}

export interface NavSection {
  id: string;
  label: string;
  labelKey?: string;
  items: NavItem[];
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isCurrent?: boolean;
}

export type RoleNavConfig = Partial<Record<Exclude<UserRole, null>, NavItem[]>>;
export type RoleSectionConfig = Record<WorkspaceRole, NavSection[]>;

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { id: 'public-home', href: '/', label: 'Home', labelKey: 'home', icon: Home, exact: true },
  { id: 'public-browse', href: '/properties', label: 'Explore Homes', labelKey: 'exploreHomes', icon: Compass },
];

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  tenant: 'Tenant',
  landlord: 'Landlord',
  moderator: 'Moderator',
  admin: 'Admin',
};

const WORKSPACE_ROLE_PRIORITY: WorkspaceRole[] = ['admin', 'moderator', 'landlord', 'tenant'];

export const WORKSPACE_NAV_SECTIONS: RoleSectionConfig = {
  tenant: [
    {
      id: 'tenant-quick-access',
      label: 'Quick Access',
      labelKey: 'quickAccess',
      items: [
        { id: 'tenant-home-link', href: '/', label: 'Home', labelKey: 'home', icon: Home, exact: true },
        { id: 'tenant-notifications-link', href: '/notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, badgeKey: 'unreadNotifications' },
      ],
    },
    {
      id: 'tenant-workspace',
      label: 'Workspace',
      labelKey: 'workspace',
      items: [
        { id: 'tenant-overview', href: '/tenant/dashboard', label: 'Overview', labelKey: 'overview', icon: LayoutDashboard, exact: true },
        { id: 'tenant-saved', href: '/tenant/favourites', label: 'Saved Homes', labelKey: 'saved', icon: Heart },
        { id: 'tenant-visits', href: '/tenant/visits', label: 'Visit Requests', labelKey: 'visitRequests', icon: CalendarDays },
        { id: 'tenant-applications', href: '/tenant/applications', label: 'Applications', labelKey: 'applications', icon: FileText },
      ],
    },
    {
      id: 'tenant-marketplace',
      label: 'Marketplace',
      labelKey: 'marketplace',
      items: [
        { id: 'tenant-browse', href: '/properties', label: 'Explore Homes', labelKey: 'exploreHomes', icon: Compass },
      ],
    },
    {
      id: 'tenant-account',
      label: 'Account',
      labelKey: 'account',
      items: [
        {
          id: 'tenant-settings',
          href: '/settings',
          label: 'Settings',
          labelKey: 'settings',
          icon: Settings,
          exact: true,
          children: [
            { id: 'tenant-profile', href: '/settings?tab=profile', label: 'Profile', labelKey: 'profile', icon: UserRound, exact: true },
            { id: 'tenant-details', href: '/settings?tab=tenant-profile', label: 'Tenant Details', labelKey: 'tenantDetails', icon: UserRound, exact: true },
            { id: 'tenant-documents', href: '/settings?tab=documents', label: 'Documents', labelKey: 'documents', icon: FileText, exact: true },
            { id: 'tenant-location', href: '/settings?tab=location', label: 'Location', labelKey: 'location', icon: MapPin, exact: true },
            { id: 'tenant-notifications', href: '/settings?tab=notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, exact: true },
            { id: 'tenant-contact-privacy', href: '/settings?tab=contact-privacy', label: 'Contact Privacy', labelKey: 'contactPrivacy', icon: Lock, exact: true },
            { id: 'tenant-security', href: '/settings?tab=security', label: 'Security', labelKey: 'security', icon: Shield, exact: true },
            { id: 'tenant-appearance', href: '/settings?tab=appearance', label: 'Appearance', labelKey: 'appearance', icon: Sun, exact: true },
            { id: 'tenant-account', href: '/settings?tab=account', label: 'Account', labelKey: 'account', icon: Settings, exact: true },
          ],
        },
      ],
    },
  ],
  landlord: [
    {
      id: 'landlord-quick-access',
      label: 'Quick Access',
      labelKey: 'quickAccess',
      items: [
        { id: 'landlord-home-link', href: '/', label: 'Home', labelKey: 'home', icon: Home, exact: true },
        { id: 'landlord-notifications-link', href: '/notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, badgeKey: 'unreadNotifications' },
      ],
    },
    {
      id: 'landlord-workspace',
      label: 'Workspace',
      labelKey: 'workspace',
      items: [
        { id: 'landlord-overview', href: '/landlord/dashboard', label: 'Overview', labelKey: 'overview', icon: LayoutDashboard, exact: true },
        {
          id: 'landlord-properties',
          href: '/landlord/properties',
          label: 'My Properties',
          labelKey: 'myProperties',
          icon: Building2,
          exact: true,
        },
        { id: 'landlord-visits', href: '/landlord/visits', label: 'Visit Requests', labelKey: 'visitRequests', icon: CalendarDays },
        { id: 'landlord-applications', href: '/landlord/applications', label: 'Applications', labelKey: 'applications', icon: FileText },
        { id: 'landlord-rent-ledger', href: '/landlord/rent-ledger', label: 'Rent Ledger', labelKey: 'rentLedger', icon: Receipt },
      ],
    },
    {
      id: 'landlord-marketplace',
      label: 'Marketplace',
      labelKey: 'marketplace',
      items: [
        { id: 'landlord-browse', href: '/properties', label: 'Browse Catalog', labelKey: 'exploreHomes', icon: Compass },
      ],
    },
    {
      id: 'landlord-account',
      label: 'Account',
      labelKey: 'account',
      items: [
        {
          id: 'landlord-settings',
          href: '/settings',
          label: 'Settings',
          labelKey: 'settings',
          icon: Settings,
          exact: true,
          children: [
            { id: 'landlord-profile', href: '/settings?tab=profile', label: 'Profile', labelKey: 'profile', icon: UserRound, exact: true },
            { id: 'landlord-location', href: '/settings?tab=location', label: 'Location', labelKey: 'location', icon: MapPin, exact: true },
            { id: 'landlord-notifications', href: '/settings?tab=notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, exact: true },
            { id: 'landlord-contact-privacy', href: '/settings?tab=contact-privacy', label: 'Contact Privacy', labelKey: 'contactPrivacy', icon: Lock, exact: true },
            { id: 'landlord-security', href: '/settings?tab=security', label: 'Security', labelKey: 'security', icon: Shield, exact: true },
            { id: 'landlord-appearance', href: '/settings?tab=appearance', label: 'Appearance', labelKey: 'appearance', icon: Sun, exact: true },
            { id: 'landlord-account', href: '/settings?tab=account', label: 'Account', labelKey: 'account', icon: Settings, exact: true },
          ],
        },
      ],
    },
  ],
  moderator: [
    {
      id: 'moderator-quick-access',
      label: 'Quick Access',
      labelKey: 'quickAccess',
      items: [
        { id: 'moderator-home-link', href: '/', label: 'Home', labelKey: 'home', icon: Home, exact: true },
        { id: 'moderator-notifications-link', href: '/notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, badgeKey: 'unreadNotifications' },
      ],
    },
    {
      id: 'moderator-workspace',
      label: 'Moderation',
      labelKey: 'moderation',
      items: [
        { id: 'moderator-overview', href: '/moderator/dashboard', label: 'Overview', labelKey: 'overview', icon: LayoutDashboard, exact: true },
        { id: 'moderator-properties', href: '/moderator/properties', label: 'Moderation Queue', labelKey: 'moderationQueue', icon: Building2 },
      ],
    },
    {
      id: 'moderator-platform',
      label: 'Platform',
      labelKey: 'platform',
      items: [
        { id: 'moderator-browse', href: '/properties', label: 'Browse Catalog', labelKey: 'exploreHomes', icon: Compass },
      ],
    },
    {
      id: 'moderator-account',
      label: 'Account',
      labelKey: 'account',
      items: [
        { id: 'moderator-settings', href: '/settings', label: 'Settings', labelKey: 'settings', icon: Settings },
      ],
    },
  ],
  admin: [
    {
      id: 'admin-quick-access',
      label: 'Quick Access',
      labelKey: 'quickAccess',
      items: [
        { id: 'admin-home-link', href: '/', label: 'Home', labelKey: 'home', icon: Home, exact: true },
        { id: 'admin-notifications-link', href: '/notifications', label: 'Notifications', labelKey: 'notifications', icon: Bell, badgeKey: 'unreadNotifications' },
      ],
    },
    {
      id: 'admin-workspace',
      label: 'Administration',
      labelKey: 'administration',
      items: [
        { id: 'admin-overview', href: '/admin/dashboard', label: 'Overview', labelKey: 'overview', icon: LayoutDashboard, exact: true },
        { id: 'admin-users', href: '/admin/users', label: 'User Directory', labelKey: 'users', icon: Users },
        { id: 'admin-properties', href: '/admin/properties', label: 'Property Catalog', labelKey: 'propertyCatalog', icon: Building2 },
        { id: 'admin-permissions', href: '/admin/permissions', label: 'Roles & Permissions', labelKey: 'permissions', icon: ShieldCheck },
      ],
    },
    {
      id: 'admin-platform',
      label: 'Platform',
      labelKey: 'platform',
      items: [
        { id: 'admin-browse', href: '/properties', label: 'Browse Marketplace', labelKey: 'exploreHomes', icon: Compass },
      ],
    },
    {
      id: 'admin-account',
      label: 'Account',
      labelKey: 'account',
      items: [
        { id: 'admin-settings', href: '/settings', label: 'Settings', labelKey: 'settings', icon: Settings },
      ],
    },
  ],
};

export const DASHBOARD_NAV_CONFIG: RoleNavConfig = {
  tenant: WORKSPACE_NAV_SECTIONS.tenant[0].items,
  landlord: WORKSPACE_NAV_SECTIONS.landlord[0].items,
  admin: WORKSPACE_NAV_SECTIONS.admin[0].items,
  moderator: WORKSPACE_NAV_SECTIONS.moderator[0].items,
};

export function normalizeWorkspaceRole(role?: UserRole | string | null): WorkspaceRole | null {
  if (!role) return null;
  const lowered = role.toLowerCase();
  if (lowered === 'super_admin' || lowered === 'admin') return 'admin';
  if (lowered === 'tenant' || lowered === 'landlord' || lowered === 'moderator') {
    return lowered;
  }
  return null;
}

export function getAvailableWorkspaceRoles(
  user?: Pick<User, 'role' | 'roles' | 'activeRole'> | null,
): WorkspaceRole[] {
  if (!user) return [];
  const collected = new Set<WorkspaceRole>();
  const primary = normalizeWorkspaceRole(user.role);
  if (primary) collected.add(primary);
  for (const r of user.roles || []) {
    const normalized = normalizeWorkspaceRole(r);
    if (normalized) collected.add(normalized);
  }
  return WORKSPACE_ROLE_PRIORITY.filter((r) => collected.has(r));
}

export function resolveActiveWorkspaceRole(
  pathname: string,
  user?: Pick<User, 'role' | 'roles' | 'activeRole'> | null,
): WorkspaceRole | null {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const available = getAvailableWorkspaceRoles(user);
  const persistedActive = normalizeWorkspaceRole(user?.activeRole);
  if (persistedActive && available.includes(persistedActive)) return persistedActive;
  if (available.length === 0) return normalizeWorkspaceRole(user?.role);

  if (cleanPath.startsWith('/admin') && available.includes('admin')) return 'admin';
  if (cleanPath.startsWith('/moderator') && available.includes('moderator')) return 'moderator';
  if (cleanPath.startsWith('/landlord') && available.includes('landlord')) return 'landlord';
  if (cleanPath.startsWith('/tenant') && available.includes('tenant')) return 'tenant';

  return persistedActive ?? normalizeWorkspaceRole(user?.role) ?? available[0];
}

export function getNavSectionsForRole(role: UserRole | string | null): NavSection[] {
  const normalized = normalizeWorkspaceRole(role);
  return normalized ? WORKSPACE_NAV_SECTIONS[normalized] : [];
}

export function getNavItemsForRole(role: UserRole | string | null): NavItem[] {
  const normalized = normalizeWorkspaceRole(role);
  if (!normalized) return [];
  return WORKSPACE_NAV_SECTIONS[normalized].flatMap((section) => section.items);
}

export function getDashboardRouteForRole(role: UserRole | string | null): string {
  const normalized = normalizeWorkspaceRole(role);
  if (!normalized) return '/';
  return `/${normalized}/dashboard`;
}

export function getNavLabel(
  item: { label: string; labelKey?: string },
  navTranslations?: Record<string, string>,
): string {
  if (item.labelKey && navTranslations && navTranslations[item.labelKey]) {
    return navTranslations[item.labelKey];
  }
  return item.label;
}

export function isHrefActive(
  href: string,
  pathname: string,
  searchParamsString = '',
  exact = false,
): boolean {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const [rawTargetPath, targetQuery] = href.split('?');
  const targetPath = rawTargetPath.replace(/\/+$/, '') || '/';

  if (targetQuery) {
    if (cleanPath !== targetPath) return false;
    const currentParams = new URLSearchParams(searchParamsString);
    const expectedParams = new URLSearchParams(targetQuery);
    for (const [key, value] of expectedParams.entries()) {
      const currentVal = currentParams.get(key);
      if (key === 'tab' && targetPath === '/settings' && value === 'profile' && !currentVal) {
        continue;
      }
      if (currentVal !== value) return false;
    }
    return true;
  }

  if (exact) {
    return cleanPath === targetPath;
  }

  if (targetPath === '/') {
    return cleanPath === '/';
  }

  return cleanPath === targetPath || cleanPath.startsWith(`${targetPath}/`);
}

export function isNavItemActive(
  item: NavItem,
  pathname: string,
  searchParamsString = '',
): boolean {
  if (isHrefActive(item.href, pathname, searchParamsString, item.exact)) {
    return true;
  }
  if (item.children?.some((child) => isHrefActive(child.href, pathname, searchParamsString, child.exact))) {
    return true;
  }
  return false;
}

export function getHeaderActionForRole(
  role: WorkspaceRole | null,
  pathname: string,
): { label: string; labelKey: string; href: string; icon: LucideIcon } | null {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  switch (role) {
    case 'landlord':
      return cleanPath === '/landlord/properties/new'
        ? null
        : { label: 'Add Property', labelKey: 'addProperty', href: '/landlord/properties/new', icon: PlusCircle };
    case 'tenant':
      return cleanPath === '/properties'
        ? null
        : { label: 'Explore Homes', labelKey: 'exploreHomes', href: '/properties', icon: Compass };
    case 'moderator':
      return cleanPath === '/moderator/properties'
        ? null
        : { label: 'Moderation Queue', labelKey: 'moderationQueue', href: '/moderator/properties', icon: ShieldCheck };
    case 'admin':
      return cleanPath === '/admin/properties'
        ? null
        : { label: 'Property Catalog', labelKey: 'propertyCatalog', href: '/admin/properties', icon: Building2 };
    default:
      return null;
  }
}

export function getSettingsTabsForRole(role: WorkspaceRole | null): Array<{ id: string; label: string; labelKey: string; icon: LucideIcon }> {
  if (!role) return [];

  const sections = getNavSectionsForRole(role);
  const accountSection = sections.find((section) => section.id === `${role}-account`);
  const settingsItem = accountSection?.items.find((item) => item.id === `${role}-settings`);

  if (!settingsItem?.children) return [];

  return settingsItem.children.map((child) => ({
    id: child.href.split('=')[1] || child.id,
    label: child.label,
    labelKey: child.labelKey || child.label,
    icon: child.icon as LucideIcon,
  }));
}

export function getBreadcrumbsForPath(
  pathname: string,
  user?: Pick<User, 'role' | 'roles' | 'activeRole'> | null,
  searchParamsString = '',
  navTranslations?: Record<string, string>,
): BreadcrumbItem[] {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const activeRole = resolveActiveWorkspaceRole(cleanPath, user);
  const rootHref = getDashboardRouteForRole(activeRole);
  const rootLabel = activeRole ? WORKSPACE_ROLE_LABELS[activeRole] : 'Workspace';

  const sections = getNavSectionsForRole(activeRole);
  const allItems = sections.flatMap((section) => section.items);

  if (cleanPath === rootHref) {
    return [{ label: rootLabel, href: rootHref }, { label: getNavLabel({ label: 'Overview', labelKey: 'overview' }, navTranslations), isCurrent: true }];
  }

  for (const item of allItems) {
    if (item.children?.length) {
      const matchedChild = item.children.find((child) =>
        isHrefActive(child.href, cleanPath, searchParamsString, child.exact),
      );
      if (matchedChild) {
        return [
          { label: rootLabel, href: rootHref },
          { label: getNavLabel(item, navTranslations), href: item.href },
          { label: getNavLabel(matchedChild, navTranslations), isCurrent: true },
        ];
      }
    }

    if (isHrefActive(item.href, cleanPath, searchParamsString, item.exact)) {
      return [
        { label: rootLabel, href: rootHref },
        { label: getNavLabel(item, navTranslations), isCurrent: true },
      ];
    }
  }

  const segments = cleanPath.split('/').filter(Boolean);
  const tail = segments[segments.length - 1] || 'Dashboard';
  const formattedTail = tail.charAt(0).toUpperCase() + tail.slice(1).replace(/-/g, ' ');
  return [
    { label: rootLabel, href: rootHref },
    { label: formattedTail, isCurrent: true },
  ];
}
