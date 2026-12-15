'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { CheckCircle, Ban, ShieldCheck, X, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

interface BulkUserActionsProps {
  selectedCount: number;
  onActivate: () => void;
  onSuspend: () => void;
  onAddRole: () => void;
  onClear: () => void;
  isProcessing?: boolean;
}

export function BulkUserActions({
  selectedCount,
  onActivate,
  onSuspend,
  onAddRole,
  onClear,
  isProcessing = false,
}: BulkUserActionsProps) {
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);

  if (selectedCount === 0) return null;

  const handleSuspendClick = () => {
    setSuspendDialogOpen(true);
  };

  const handleConfirmSuspend = () => {
    setSuspendDialogOpen(false);
    onSuspend();
  };

  return (
    <>
    <div className="flex items-center gap-3 p-3 bg-primary/5 border border-primary/20 rounded-lg">
      <Badge variant="primary" className="text-xs">
        {selectedCount} selected
      </Badge>
      <div className="h-4 w-px bg-border" />
      <Button
        variant="default"
        size="sm"
        onClick={onActivate}
        disabled={isProcessing}
        className="h-8 px-3 text-xs"
      >
        <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
        Activate
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleSuspendClick}
        disabled={isProcessing}
        className="h-8 px-3 text-xs text-error hover:text-error hover:bg-error/5"
      >
        <Ban className="h-3.5 w-3.5 mr-1.5" />
        Suspend
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={onAddRole}
        disabled={isProcessing}
        className="h-8 px-3 text-xs"
      >
        <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
        Add Role
      </Button>
      <div className="h-4 w-px bg-border ml-auto" />
      <Button
        variant="ghost"
        size="sm"
        onClick={onClear}
        disabled={isProcessing}
        className="h-8 px-3 text-xs"
      >
        <X className="h-3.5 w-3.5 mr-1.5" />
        Clear
      </Button>
    </div>

    {/* Suspend Confirmation Dialog */}
    <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Suspend User Accounts</DialogTitle>
          <DialogDescription>
            Are you sure you want to suspend {selectedCount} user account(s)? This will prevent them from accessing the platform.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-destructive">Warning</p>
            <p className="text-muted-foreground mt-1">
              The selected users will be unable to log in or access their accounts until they are reactivated.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSuspendDialogOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirmSuspend} disabled={isProcessing}>
            {isProcessing ? 'Suspending...' : 'Suspend Accounts'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
