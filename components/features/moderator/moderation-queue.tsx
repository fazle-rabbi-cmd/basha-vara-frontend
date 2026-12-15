'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, CheckCircle, XCircle, AlertTriangle, FileText, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModerationQueueProps {
  pendingReviews: number;
  reviewedToday: number;
  rejectedToday: number;
  avgReviewTime?: string;
  className?: string;
}

export function ModerationQueue({
  pendingReviews,
  reviewedToday,
  rejectedToday,
  avgReviewTime,
  className,
}: ModerationQueueProps) {
  const totalReviewed = reviewedToday + rejectedToday;
  const rejectionRate = totalReviewed > 0 ? Math.round((rejectedToday / totalReviewed) * 100) : 0;

  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5', className)}>
      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Pending Reviews
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {pendingReviews}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Awaiting moderation
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning transition-transform hover:scale-105">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Reviewed Today
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {reviewedToday}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {totalReviewed} total reviews
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform hover:scale-105">
              <FileText className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Rejection Rate
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {rejectionRate}%
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {rejectedToday} rejected
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-error/10 text-error transition-transform hover:scale-105">
              <XCircle className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Avg Review Time
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
                {avgReviewTime || '--'}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Time to review
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success transition-transform hover:scale-105">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
