'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, X, Eye, MessageSquare, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChecklistItem {
  id: string;
  label: string;
  description?: string;
  required: boolean;
  passed?: boolean;
}

interface ContentReviewChecklistProps {
  items: ChecklistItem[];
  onToggleItem: (itemId: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onMessage?: () => void;
  isProcessing?: boolean;
  allRequiredPassed?: boolean;
  className?: string;
}

export function ContentReviewChecklist({
  items,
  onToggleItem,
  onApprove,
  onReject,
  onMessage,
  isProcessing = false,
  allRequiredPassed = false,
  className,
}: ContentReviewChecklistProps) {
  const passedCount = items.filter((item) => item.passed).length;
  const requiredCount = items.filter((item) => item.required).length;
  const requiredPassed = items.filter((item) => item.required && item.passed).length;

  return (
    <Card className={cn('rounded-xl border-border/70 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold leading-tight flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" />
            Content Review Checklist
          </CardTitle>
          <Badge variant={allRequiredPassed ? 'success' : 'warning'} className="text-xs">
            {requiredPassed}/{requiredCount} Required
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 mb-6">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleItem(item.id)}
              disabled={isProcessing}
              className={cn(
                'w-full flex items-start gap-3 p-3 rounded-lg border transition-colors text-left',
                item.passed
                  ? 'bg-success/5 border-success/30 hover:bg-success/10'
                  : 'bg-muted/30 border-border/70 hover:bg-muted/50',
                isProcessing && 'opacity-50 cursor-not-allowed',
              )}
            >
              <div
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors mt-0.5',
                  item.passed
                    ? 'border-success bg-success text-success-foreground'
                    : 'border-border bg-background',
                )}
              >
                {item.passed && <Check className="h-3 w-3" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn('text-sm font-medium', item.passed ? 'text-foreground' : 'text-muted-foreground')}>
                    {item.label}
                  </span>
                  {item.required && (
                    <Badge variant="outline" className="text-[10px] px-1 h-4">
                      Required
                    </Badge>
                  )}
                </div>
                {item.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={onApprove}
              disabled={!allRequiredPassed || isProcessing}
              className="flex-1"
            >
              <Check className="h-4 w-4 mr-2" />
              Approve & Publish
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onReject}
              disabled={isProcessing}
              className="flex-1 text-error hover:text-error hover:bg-error/5"
            >
              <X className="h-4 w-4 mr-2" />
              Reject
            </Button>
          </div>
          {onMessage && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMessage}
              disabled={isProcessing}
              className="w-full"
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Request Changes
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
