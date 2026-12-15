'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { CheckCircle, Pause, Archive, X, AlertTriangle } from 'lucide-react';
import { ListingStatus } from '@/types';
import { useState } from 'react';

interface BulkModerationActionsProps {
  selectedCount: number;
  onPublish: () => void;
  onPause: () => void;
  onArchive: () => void;
  onClear: () => void;
  isProcessing?: boolean;
}

export function BulkModerationActions({
  selectedCount,
  onPublish,
  onPause,
  onArchive,
  onClear,
  isProcessing = false,
}: BulkModerationActionsProps) {
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);

  if (selectedCount === 0) return null;

  const handleArchiveClick = () => {
    setArchiveDialogOpen(true);
  };

  const handleConfirmArchive = () => {
    setArchiveDialogOpen(false);
    onArchive();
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
        onClick={onPublish}
        disabled={isProcessing}
        className="h-8 px-3 text-xs"
      >
        <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
        Publish
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={onPause}
        disabled={isProcessing}
        className="h-8 px-3 text-xs"
      >
        <Pause className="h-3.5 w-3.5 mr-1.5" />
        Pause
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleArchiveClick}
        disabled={isProcessing}
        className="h-8 px-3 text-xs text-error hover:text-error hover:bg-error/5"
      >
        <Archive className="h-3.5 w-3.5 mr-1.5" />
        Archive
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

    {/* Archive Confirmation Dialog */}
    <Dialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive Property Listings</DialogTitle>
          <DialogDescription>
            Are you sure you want to archive {selectedCount} property listing(s)? This will remove them from the active catalog.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-destructive">Warning</p>
            <p className="text-muted-foreground mt-1">
              Archived listings will not appear in the public catalog. You can restore them later if needed.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setArchiveDialogOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirmArchive} disabled={isProcessing}>
            {isProcessing ? 'Archiving...' : 'Archive Listings'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
