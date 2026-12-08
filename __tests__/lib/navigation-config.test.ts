import { describe, it, expect } from 'vitest';
import {
  PUBLIC_NAV_ITEMS,
  getAvailableWorkspaceRoles,
  getBreadcrumbsForPath,
  getDashboardRouteForRole,
  getHeaderActionForRole,
  getNavItemsForRole,
  getNavSectionsForRole,
  isHrefActive,
  isNavItemActive,
  normalizeWorkspaceRole,
  resolveActiveWorkspaceRole,
} from '@/lib/navigation-config';

describe('navigation-config', () => {
  it('normalizes roles including super_admin to admin', () => {
    expect(normalizeWorkspaceRole('super_admin')).toBe('admin');
    expect(normalizeWorkspaceRole('admin')).toBe('admin');
    expect(normalizeWorkspaceRole('landlord')).toBe('landlord');
    expect(normalizeWorkspaceRole('tenant')).toBe('tenant');
    expect(normalizeWorkspaceRole('moderator')).toBe('moderator');
    expect(normalizeWorkspaceRole(null)).toBeNull();
  });

  it('resolves multi-role workspace context from pathname', () => {
    const multiRoleUser = { role: 'tenant' as const, roles: ['tenant', 'landlord'] };
    expect(getAvailableWorkspaceRoles(multiRoleUser)).toEqual(['landlord', 'tenant']);
    expect(resolveActiveWorkspaceRole('/landlord/visits', multiRoleUser)).toBe('landlord');
    expect(resolveActiveWorkspaceRole('/tenant/applications', multiRoleUser)).toBe('tenant');
    expect(resolveActiveWorkspaceRole('/settings', multiRoleUser)).toBe('tenant');
    expect(resolveActiveWorkspaceRole('/admin/users', multiRoleUser)).toBe('tenant');
  });

  it('exposes strictly role-scoped navigation sections and routes', () => {
    const tenantHrefs = getNavSectionsForRole('tenant').flatMap((s) => s.items.map((i) => i.href));
    expect(tenantHrefs).toContain('/tenant/dashboard');
    expect(tenantHrefs).toContain('/tenant/favourites');
    expect(tenantHrefs).toContain('/tenant/visits');
    expect(tenantHrefs).toContain('/tenant/applications');
    expect(tenantHrefs).not.toContain('/admin/users');
    expect(tenantHrefs).not.toContain('/landlord/rent-ledger');

    const tenantSettings = getNavSectionsForRole('tenant')
      .flatMap((section) => section.items)
      .find((item) => item.id === 'tenant-settings');
    expect(tenantSettings?.children?.map((item) => item.href)).toEqual([
      '/settings?tab=profile',
      '/settings?tab=tenant-profile',
      '/settings?tab=documents',
      '/settings?tab=location',
      '/settings?tab=notifications',
      '/settings?tab=contact-privacy',
      '/settings?tab=security',
      '/settings?tab=appearance',
      '/settings?tab=account',
    ]);

    const landlordItems = getNavItemsForRole('landlord');
    expect(landlordItems.some((i) => i.href === '/landlord/rent-ledger')).toBe(true);
    expect(landlordItems.some((i) => i.href === '/admin/permissions')).toBe(false);

    const adminHrefs = getNavSectionsForRole('super_admin').flatMap((s) => s.items.map((i) => i.href));
    expect(adminHrefs).toContain('/admin/users');
    expect(adminHrefs).toContain('/admin/permissions');

    expect(getDashboardRouteForRole('moderator')).toBe('/moderator/dashboard');
  });

  it('matches exact routes, sub-routes, and query tab hrefs accurately', () => {
    expect(isHrefActive('/', '/', '', true)).toBe(true);
    expect(isHrefActive('/', '/properties', '', true)).toBe(false);
    expect(isHrefActive('/landlord/properties', '/landlord/properties', '', true)).toBe(true);
    expect(isHrefActive('/landlord/properties', '/landlord/properties/new', '', true)).toBe(false);
    expect(isHrefActive('/settings?tab=profile', '/settings', '', true)).toBe(true);
    expect(isHrefActive('/settings?tab=documents', '/settings', '', true)).toBe(false);
    expect(isHrefActive('/settings?tab=documents', '/settings', 'tab=documents', true)).toBe(true);

    const settingsParent = getNavSectionsForRole('landlord')
      .flatMap((section) => section.items)
      .find((i) => i.href === '/settings')!;
    expect(isNavItemActive(settingsParent, '/settings', 'tab=contact-privacy')).toBe(true);
  });

  it('generates contextual header actions and hierarchical breadcrumbs', () => {
    expect(PUBLIC_NAV_ITEMS.map((item) => item.href)).toEqual(['/', '/properties']);
    expect(getHeaderActionForRole('landlord', '/landlord/dashboard')?.href).toBe('/landlord/properties/new');
    expect(getHeaderActionForRole('landlord', '/landlord/properties/new')).toBeNull();
    expect(getHeaderActionForRole('tenant', '/tenant/dashboard')?.href).toBe('/properties');

    const landlordSettingsBreadcrumbs = getBreadcrumbsForPath('/settings', {
      role: 'landlord',
      roles: ['landlord'],
    });
    expect(landlordSettingsBreadcrumbs).toEqual([
      { label: 'Landlord', href: '/landlord/dashboard' },
      { label: 'Settings', href: '/settings' },
      { label: 'Profile', isCurrent: true },
    ]);

    const adminUsersBreadcrumbs = getBreadcrumbsForPath('/admin/users', { role: 'admin', roles: ['admin'] });
    expect(adminUsersBreadcrumbs).toEqual([
      { label: 'Admin', href: '/admin/dashboard' },
      { label: 'User Directory', isCurrent: true },
    ]);
  });
});
