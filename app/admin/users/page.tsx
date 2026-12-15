'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  Users,
  Search,
  Filter,
  ShieldCheck,
  UserCheck,
  Ban,
  Mail,
  Phone,
  Calendar,
  RefreshCw,
  Plus,
  X,
  AlertTriangle,
  Copy,
  AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/components/shared/toast';
import { apiClient, clearCache } from '@/lib/api-client';
import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { User, UserRole, UserStatus, Role } from '@/types';
import { useAuth } from '@/features/auth/auth-context';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { PullToRefreshIndicator } from '@/components/shared/pull-to-refresh-indicator';
import { Pagination } from '@/components/ui/pagination';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { useSearchParams } from 'next/navigation';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-page-header';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';
import { BulkUserActions } from '@/components/features/admin';

const USER_PAGE_SIZES = [10, 20, 50] as const;

function AdminUsersManagementContent() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 20,
    allowedLimits: USER_PAGE_SIZES,
  });

  const searchQuery = searchParams.get('search') || '';
  const roleFilter = searchParams.get('role') || 'all';
  const statusFilter = searchParams.get('status') || 'all';

  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [roles, setRoles] = useState<Role[]>([]);
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  const [isAddRoleDialogOpen, setIsAddRoleDialogOpen] = useState(false);
  const [isRemoveRoleDialogOpen, setIsRemoveRoleDialogOpen] = useState(false);
  const [isCreateUserDialogOpen, setIsCreateUserDialogOpen] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isResetPasswordDialogOpen, setIsResetPasswordDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedRoleToRemove, setSelectedRoleToRemove] = useState<string | null>(null);
  const [isAddingRole, setIsAddingRole] = useState(false);
  const [isRemovingRole, setIsRemovingRole] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState('tenant');
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [userToSuspend, setUserToSuspend] = useState<User | null>(null);

  const isSuperAdmin = user?.roles?.includes('super_admin');
  const isAdmin = user?.roles?.includes('admin') || isSuperAdmin;

  const fetchUsers = useCallback(async () => {
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    try {
      clearCache();
      const res = await apiClient.admin.getUsers(
        {
          page,
          limit,
          search: searchQuery || undefined,
          role: roleFilter === 'all' ? undefined : roleFilter,
          status: statusFilter === 'all' ? undefined : statusFilter,
        },
        { signal: req.signal },
      );
      if (!req.isCurrent()) return;
      setUsers(res.data);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
      });
    } catch (error: any) {
      if (error?.name === 'AbortError' || !req.isCurrent()) return;
      const msg = error instanceof Error ? error.message : 'Failed to load users';
      setFetchError(msg);
      showToast('error', 'Failed to load users');
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [beginRequest, page, limit, searchQuery, roleFilter, statusFilter, showToast]);

  const fetchRoles = useCallback(async () => {
    try {
      const data = await apiClient.admin.getRoles();
      setRoles(data);
    } catch {
      showToast('error', 'Failed to load roles');
    }
  }, [showToast]);

  const { isPulling, pullDistance, isRefreshing } = usePullToRefresh({
    onRefresh: fetchUsers,
    threshold: 80,
  });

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
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const filteredUsers = users;

  const handleToggleStatus = async (targetUser: User) => {
    const currentStatus = targetUser.status || 'ACTIVE';
    const newStatus: UserStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    if (newStatus === 'SUSPENDED') {
      setUserToSuspend(targetUser);
      setSuspendDialogOpen(true);
      return;
    }

    try {
      await apiClient.admin.updateUserStatus(targetUser.id, newStatus as any);
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, status: newStatus } : u)),
      );
      showToast('success', `User account for ${targetUser.name} has been activated.`);
    } catch {
      showToast('error', 'Failed to update user status.');
    }
  };

  const handleConfirmSuspend = async () => {
    if (!userToSuspend) return;
    try {
      await apiClient.admin.updateUserStatus(userToSuspend.id, 'SUSPENDED' as any);
      setUsers((prev) =>
        prev.map((u) => (u.id === userToSuspend.id ? { ...u, status: 'SUSPENDED' } : u)),
      );
      showToast('error', `User account for ${userToSuspend.name} has been suspended.`);
    } catch {
      showToast('error', 'Failed to suspend user account.');
    } finally {
      setSuspendDialogOpen(false);
      setUserToSuspend(null);
    }
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      await apiClient.admin.updateUserRole(userId, newRole as string);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
      );
      showToast('success', `User role updated to ${newRole}.`);
      setEditingRoleUserId(null);
    } catch {
      showToast('error', 'Failed to update user role.');
    }
  };

  const handleAddRole = async (userId: string, role: string) => {
    if (!selectedUser) return;

    setIsAddingRole(true);
    try {
      await apiClient.admin.updateUserRole(userId, role);
      showToast('success', `Role ${role} added to user successfully`);
      setIsAddRoleDialogOpen(false);
      setSelectedUser(null);
      await fetchUsers();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to add role');
    } finally {
      setIsAddingRole(false);
    }
  };

  const handleRemoveRole = async () => {
    if (!selectedUser || !selectedRoleToRemove) return;

    setIsRemovingRole(true);
    try {
      await apiClient.admin.removeUserRole(selectedUser.id, selectedRoleToRemove);
      showToast('success', 'Role removed from user successfully');
      setIsRemoveRoleDialogOpen(false);
      setSelectedUser(null);
      setSelectedRoleToRemove(null);
      await fetchUsers();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to remove role');
    } finally {
      setIsRemovingRole(false);
    }
  };

  const openAddRoleDialog = (user: User) => {
    setSelectedUser(user);
    setIsAddRoleDialogOpen(true);
  };

  const openRemoveRoleDialog = (user: User, roleId: string) => {
    setSelectedUser(user);
    setSelectedRoleToRemove(roleId);
    setIsRemoveRoleDialogOpen(true);
  };

  const handleCreateUser = async () => {
    if (!newUserEmail || !newUserName) {
      showToast('error', 'Email and name are required');
      return;
    }

    setIsCreatingUser(true);
    try {
      const result = await apiClient.admin.createUser(newUserEmail, newUserName, newUserPhone, newUserRole);
      setGeneratedPassword(result.password);
      setIsCreateUserDialogOpen(false);
      setIsPasswordDialogOpen(true);
      setNewUserEmail('');
      setNewUserName('');
      setNewUserPhone('');
      setNewUserRole('tenant');
      await fetchUsers();
      showToast('success', 'User created successfully');
    } catch (error: any) {
      showToast('error', error.message || 'Failed to create user');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser) return;

    setIsResettingPassword(true);
    try {
      const result = await apiClient.admin.resetUserPassword(selectedUser.id);
      setGeneratedPassword(result.password);
      setIsResetPasswordDialogOpen(false);
      setIsPasswordDialogOpen(true);
      showToast('success', 'Password reset successfully');
    } catch (error: any) {
      showToast('error', error.message || 'Failed to reset password');
    } finally {
      setIsResettingPassword(false);
    }
  };

  const openResetPasswordDialog = (user: User) => {
    setSelectedUser(user);
    setIsResetPasswordDialogOpen(true);
  };

  const closePasswordDialog = () => {
    setIsPasswordDialogOpen(false);
    setGeneratedPassword('');
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(userId)) {
        newSet.delete(userId);
      } else {
        newSet.add(userId);
      }
      return newSet;
    });
  };

  const toggleAllSelection = () => {
    if (selectedUserIds.size === filteredUsers.length) {
      setSelectedUserIds(new Set());
    } else {
      setSelectedUserIds(new Set(filteredUsers.map((u) => u.id)));
    }
  };

  const clearSelection = () => {
    setSelectedUserIds(new Set());
  };

  const handleBulkActivate = async () => {
    setIsBulkProcessing(true);
    try {
      await Promise.all(
        Array.from(selectedUserIds).map((id) =>
          apiClient.admin.updateUserStatus(id, 'ACTIVE' as any)
        )
      );
      showToast('success', `Activated ${selectedUserIds.size} users`);
      setSelectedUserIds(new Set());
      await fetchUsers();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to activate users');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkSuspend = async () => {
    setIsBulkProcessing(true);
    try {
      await Promise.all(
        Array.from(selectedUserIds).map((id) =>
          apiClient.admin.updateUserStatus(id, 'SUSPENDED' as any)
        )
      );
      showToast('success', `Suspended ${selectedUserIds.size} users`);
      setSelectedUserIds(new Set());
      await fetchUsers();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to suspend users');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkAddRole = () => {
    setSelectedUser(filteredUsers.find((u) => u.id === Array.from(selectedUserIds)[0]) || null);
    setIsAddRoleDialogOpen(true);
  };

  const getRoleBadgeVariant = (role: UserRole): 'error' | 'default' | 'secondary' | 'outline' => {
    switch (role) {
      case 'super_admin':
        return 'error';
      case 'admin':
        return 'error';
      case 'moderator':
        return 'default';
      case 'landlord':
        return 'default';
      case 'tenant':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  return (
    <>
      <PullToRefreshIndicator
        pullDistance={pullDistance}
        isPulling={isPulling}
        isRefreshing={isRefreshing}
        threshold={80}
      />
      <div>
        <DashboardPageHeader
          title="User Directory & Permissions"
          description="Manage accounts, enforce role-based access, and oversee account suspension states."
          eyebrow="Admin workspace"
          actions={(
            <>
              <Badge variant="outline" className="px-3 py-1 text-sm">
                Total Users: {pagination.total}
              </Badge>
              {isAdmin && (
                <Button size="sm" onClick={() => setIsCreateUserDialogOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Create User
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={fetchUsers} disabled={isLoading}>
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </>
          )}
        />

        {/* Filter Bar */}
        <Card ref={resultsTopRef} className="mb-6 border-border/70 shadow-sm">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, email, or phone number..."
                  className="pl-9"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                <select
                  value={roleFilter}
                  onChange={(e) => updateQueryParams({ role: e.target.value === 'all' ? undefined : e.target.value, page: 1 })}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Roles</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.name.toLowerCase()}>
                      {role.displayName || role.name}s
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0" />
                <select
                  value={statusFilter}
                  onChange={(e) => updateQueryParams({ status: e.target.value === 'all' ? undefined : e.target.value, page: 1 })}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Account Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions Bar */}
        <BulkUserActions
          selectedCount={selectedUserIds.size}
          onActivate={handleBulkActivate}
          onSuspend={handleBulkSuspend}
          onAddRole={handleBulkAddRole}
          onClear={clearSelection}
          isProcessing={isBulkProcessing}
        />

        {fetchError ? (
          <DashboardFetchError
            message={fetchError}
            onRetry={fetchUsers}
            isRetrying={isLoading}
          />
        ) : (
        /* User Accounts Table */
        <Card className="overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b border-border text-muted-foreground font-medium text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-4 pl-6 w-10">
                    <input
                      type="checkbox"
                      checked={selectedUserIds.size === filteredUsers.length && filteredUsers.length > 0}
                      onChange={toggleAllSelection}
                      className="h-4 w-4 rounded border-border"
                    />
                  </th>
                  <th className="p-4">User / Contact</th>
                  <th className="p-4">Assigned Role</th>
                  <th className="p-4">Account Status</th>
                  <th className="p-4">Member Since</th>
                  <th className="p-4 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  [1, 2, 3].map((i) => (
                    <tr key={i}>
                      <td className="p-4 pl-6"><Skeleton className="h-5 w-40" /></td>
                      <td className="p-4"><Skeleton className="h-5 w-20" /></td>
                      <td className="p-4"><Skeleton className="h-5 w-16" /></td>
                      <td className="p-4"><Skeleton className="h-5 w-24" /></td>
                      <td className="p-4 text-right pr-6"><Skeleton className="h-8 w-24 ml-auto" /></td>
                    </tr>
                  ))
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      No users match the criteria.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const status = u.status || 'ACTIVE';
                    const isSuspended = status === 'SUSPENDED';

                    return (
                      <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-4 pl-6">
                          <input
                            type="checkbox"
                            checked={selectedUserIds.has(u.id)}
                            onChange={() => toggleUserSelection(u.id)}
                            className="h-4 w-4 rounded border-border"
                          />
                        </td>
                        <td className="p-4">
                          <div className="font-semibold text-foreground">{u.name}</div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {u.email}
                            </span>
                            {u.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {u.phone}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1.5">
                            {u.roles && u.roles.length > 0 ? (
                              u.roles.map((role) => {
                                const isSystemRole = ['admin', 'super_admin', 'moderator', 'landlord', 'tenant'].includes(role);
                                const hasMultipleSystemRoles = u.roles!.filter((r: string) => ['admin', 'super_admin', 'moderator', 'landlord', 'tenant'].includes(r)).length > 1;
                                const canRemove = isAdmin && (
                                  isSuperAdmin ? isSystemRole && hasMultipleSystemRoles : (role === 'tenant' || role === 'landlord') && hasMultipleSystemRoles
                                );

                                return (
                                  <div key={role} className="flex items-center gap-1">
                                    <Badge variant={getRoleBadgeVariant(role as UserRole)} className="uppercase text-xs font-semibold">
                                      {role}
                                    </Badge>
                                    {canRemove && (
                                      <button
                                        onClick={() => openRemoveRoleDialog(u, role)}
                                        className="text-muted-foreground hover:text-destructive transition-colors"
                                        title={`Remove ${role} role`}
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            ) : (
                              <Badge variant="outline" className="text-xs">No roles</Badge>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <Badge variant={isSuspended ? 'error' : 'success'}>
                            {status}
                          </Badge>
                        </td>
                        <td className="p-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(u.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="p-4 text-right pr-6">
                          <div className="flex items-center justify-end gap-2">
                            {isAdmin && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openAddRoleDialog(u)}
                              >
                                <Plus className="h-3.5 w-3.5 mr-1" />
                                Add Role
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openResetPasswordDialog(u)}
                              >
                                Reset Password
                              </Button>
                            )}
                            <Button
                              variant={isSuspended ? 'outline' : 'destructive'}
                              size="sm"
                              onClick={() => handleToggleStatus(u)}
                              className={!isSuspended ? '' : 'text-emerald-600 border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-emerald-950'}
                            >
                              {isSuspended ? (
                                <>
                                  <UserCheck className="h-3.5 w-3.5 mr-1" />
                                  Activate
                                </>
                              ) : (
                                <>
                                  <Ban className="h-3.5 w-3.5 mr-1" />
                                  Suspend
                                </>
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
        )}

        <Pagination
          page={pagination.page || page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={limit}
          onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
          onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
          pageSizeOptions={[...USER_PAGE_SIZES]}
          itemLabel="users"
          isLoading={isLoading}
          scrollTargetRef={resultsTopRef}
          ariaLabel="Admin users pagination"
        />

        {/* Add Role Dialog */}
        <Dialog open={isAddRoleDialogOpen} onOpenChange={setIsAddRoleDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Role to User</DialogTitle>
              <DialogDescription>
                Assign an additional role to {selectedUser?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Select Role</label>
                <select
                  id="role-select"
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  defaultValue=""
                >
                  <option value="" disabled>Choose a role...</option>
                  {roles
                    .filter((role) => {
                      if (isSuperAdmin) {
                        return true;
                      }
                      return role.name !== 'ADMIN' && role.name !== 'SUPER_ADMIN';
                    })
                    .map((role) => (
                      <option key={role.id} value={role.name.toLowerCase()}>
                        {role.displayName || role.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddRoleDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const select = document.getElementById('role-select') as HTMLSelectElement;
                  if (select?.value && selectedUser) {
                    handleAddRole(selectedUser.id, select.value);
                  }
                }}
                disabled={isAddingRole}
              >
                {isAddingRole ? 'Adding...' : 'Add Role'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Remove Role Dialog */}
        <Dialog open={isRemoveRoleDialogOpen} onOpenChange={setIsRemoveRoleDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remove Role</DialogTitle>
              <DialogDescription>
                Are you sure you want to remove the "{selectedRoleToRemove}" role from {selectedUser?.name}?
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-destructive">Warning</p>
                <p className="text-muted-foreground mt-1">
                  You cannot remove the last system role from a user. Ensure the user will have at least one system role after removal.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsRemoveRoleDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleRemoveRole} disabled={isRemovingRole}>
                {isRemovingRole ? 'Removing...' : 'Remove Role'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Create User Dialog */}
        <Dialog open={isCreateUserDialogOpen} onOpenChange={setIsCreateUserDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>Create a new user account with auto-generated password</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Email</label>
                <Input
                  type="email"
                  placeholder="user@example.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Full Name</label>
                <Input
                  placeholder="John Doe"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Phone (Optional)</label>
                <Input
                  placeholder="+880 1XXX-XXXXXX"
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {roles
                    .filter((role) => {
                      if (isSuperAdmin) {
                        return true;
                      }
                      return role.name !== 'ADMIN' && role.name !== 'SUPER_ADMIN';
                    })
                    .map((role) => (
                      <option key={role.id} value={role.name.toLowerCase()}>
                        {role.displayName || role.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateUserDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateUser} disabled={isCreatingUser}>
                {isCreatingUser ? 'Creating...' : 'Create User'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reset Password Confirmation Dialog */}
        <Dialog open={isResetPasswordDialogOpen} onOpenChange={setIsResetPasswordDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reset Password</DialogTitle>
              <DialogDescription>
                Are you sure you want to reset the password for {selectedUser?.name}?
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-destructive">Warning</p>
                <p className="text-muted-foreground mt-1">
                  This will generate a new password for the user. The old password will no longer work.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsResetPasswordDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleResetPassword} disabled={isResettingPassword}>
                {isResettingPassword ? 'Resetting...' : 'Reset Password'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Generated Password Dialog */}
        <Dialog open={isPasswordDialogOpen} onOpenChange={closePasswordDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Password Generated</DialogTitle>
              <DialogDescription>
                Save this password securely. It will not be shown again.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">Generated Password:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-lg font-mono font-bold text-primary bg-background px-3 py-2 rounded border">
                    {generatedPassword}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(generatedPassword);
                      showToast('success', 'Password copied to clipboard');
                    }}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy
                  </Button>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-600">Important</p>
                  <p className="text-muted-foreground mt-1">
                    This password will only be shown once. Make sure to save it securely and share it with the user manually.
                  </p>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={closePasswordDialog}>
                I have saved the password
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Suspend Confirmation Dialog */}
        <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Suspend User Account</DialogTitle>
              <DialogDescription>
                Are you sure you want to suspend the account for "{userToSuspend?.name}"? This will prevent them from accessing the platform.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-destructive">Warning</p>
                <p className="text-muted-foreground mt-1">
                  The user will be unable to log in or access their account until it is reactivated.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSuspendDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleConfirmSuspend}>
                Suspend Account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}

export default function AdminUsersManagementPage() {
  return (
    <Suspense fallback={
      <div>
        <Skeleton className="h-10 w-64 mb-6" />
        <Card className="p-6"><Skeleton className="h-64 w-full" /></Card>
      </div>
    }>
      <AdminUsersManagementContent />
    </Suspense>
  );
}
