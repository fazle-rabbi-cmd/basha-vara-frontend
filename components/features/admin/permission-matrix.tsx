'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Permission {
  id: string;
  name: string;
  description: string;
  category?: string;
}

interface Role {
  id: string;
  name: string;
  displayName: string;
  description: string;
  permissions: Permission[];
}

interface PermissionMatrixProps {
  roles: Role[];
  permissions: Permission[];
  selectedRole: string | null;
  onRoleSelect: (roleId: string) => void;
  onPermissionToggle: (permissionId: string) => void;
  localPermissions: Set<string>;
  className?: string;
}

export function PermissionMatrix({
  roles,
  permissions,
  selectedRole,
  onRoleSelect,
  onPermissionToggle,
  localPermissions,
  className,
}: PermissionMatrixProps) {
  const groupedPermissions = permissions.reduce((acc, perm) => {
    const category = perm.category || 'general';
    if (!acc[category]) acc[category] = [];
    acc[category].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  const getPermissionCount = (role: Role) => role.permissions.length;

  return (
    <div className={cn('grid grid-cols-1 lg:grid-cols-3 gap-6', className)}>
      <div className="lg:col-span-1">
        <Card className="rounded-xl border-border/70 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Select Role</CardTitle>
            <CardDescription className="text-xs">Choose a role to manage its permissions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {roles.map((role) => {
              const isSuperAdminRole = role.name === 'SUPER_ADMIN';
              return (
                <div
                  key={role.id}
                  className={cn(
                    'p-4 rounded-lg border transition-all cursor-pointer',
                    selectedRole === role.id
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-muted/30 border-border hover:bg-muted/50'
                  )}
                  onClick={() => onRoleSelect(role.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="font-semibold text-sm">{role.displayName || role.name}</div>
                      <div className="text-xs text-muted-foreground mt-1 line-clamp-1">
                        {role.description || 'No description'}
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {getPermissionCount(role)} perms
                    </Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card className="rounded-xl border-border/70 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Permission Matrix
            </CardTitle>
            <CardDescription className="text-xs">
              {selectedRole
                ? `Manage permissions for ${roles.find((r) => r.id === selectedRole)?.displayName || 'selected role'}`
                : 'Select a role to view and manage its permissions'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedRole ? (
              <div className="space-y-4 max-h-[600px] overflow-y-auto">
                {Object.entries(groupedPermissions).map(([category, categoryPerms]) => (
                  <div key={category}>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      {category}
                    </h4>
                    <div className="space-y-2">
                      {categoryPerms.map((permission) => (
                        <div
                          key={permission.id}
                          className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                        >
                          <button
                            onClick={() => onPermissionToggle(permission.id)}
                            className={cn(
                              'mt-0.5 p-1 rounded-full border transition-colors shrink-0',
                              localPermissions.has(permission.id)
                                ? 'bg-primary border-primary text-primary-foreground'
                                : 'bg-background border-border hover:border-primary/50'
                            )}
                          >
                            {localPermissions.has(permission.id) ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <X className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">{permission.name}</div>
                            <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                              {permission.description || 'No description'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <ShieldCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Select a role from the left to manage its permissions</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
