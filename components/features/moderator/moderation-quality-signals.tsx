'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Flag, ShieldCheck, TrendingDown, TrendingUp, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QualitySignalItem {
  label: string;
  value: number;
  color: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  trend?: 'up' | 'down' | 'stable';
}

interface ModerationQualitySignalsProps {
  flaggedContent: number;
  reportsReceived: number;
  resolvedToday: number;
  qualityScore?: number;
  trend?: 'improving' | 'declining' | 'stable';
  signals?: QualitySignalItem[];
  className?: string;
}

const colorStyles = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-error',
  info: 'bg-blue-500',
  neutral: 'bg-muted-foreground',
};

export function ModerationQualitySignals({
  flaggedContent,
  reportsReceived,
  resolvedToday,
  qualityScore,
  trend = 'stable',
  signals,
  className,
}: ModerationQualitySignalsProps) {
  const trendIcon = trend === 'improving' ? TrendingUp : trend === 'declining' ? TrendingDown : Activity;
  const trendColor = trend === 'improving' ? 'text-success' : trend === 'declining' ? 'text-error' : 'text-muted-foreground';

  const defaultSignals: QualitySignalItem[] = [
    { label: 'Flagged Content', value: flaggedContent, color: 'danger', trend: flaggedContent > 0 ? 'up' : 'stable' },
    { label: 'Reports Received', value: reportsReceived, color: 'warning', trend: 'stable' },
    { label: 'Resolved Today', value: resolvedToday, color: 'success', trend: 'up' },
  ];

  const displaySignals = signals || defaultSignals;

  return (
    <div className={cn('grid grid-cols-1 lg:grid-cols-2 gap-6', className)}>
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold leading-tight flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Quality Overview
            </CardTitle>
            {qualityScore !== undefined && (
              <Badge variant={qualityScore >= 80 ? 'success' : qualityScore >= 60 ? 'warning' : 'danger'} className="text-xs">
                {qualityScore}% Score
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 mb-4">
            <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg', trend === 'improving' ? 'bg-success/10' : trend === 'declining' ? 'bg-error/10' : 'bg-muted')}>
              <trendIcon className={cn('h-5 w-5', trendColor)} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Platform Quality</p>
              <p className="text-xs text-muted-foreground capitalize">{trend} trend</p>
            </div>
          </div>

          <div className="space-y-3">
            {displaySignals.map((signal) => (
              <div key={signal.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className={`h-2 w-2 rounded-full ${colorStyles[signal.color]}`} aria-hidden="true" />
                  {signal.label}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground leading-tight">
                    {signal.value}
                  </span>
                  {signal.trend === 'up' && <TrendingUp className="h-3 w-3 text-error" />}
                  {signal.trend === 'down' && <TrendingDown className="h-3 w-3 text-success" />}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold leading-tight flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            Attention Required
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {flaggedContent > 0 && (
              <div className="flex items-start gap-3 p-3 bg-error/5 border border-error/20 rounded-lg">
                <Flag className="h-5 w-5 text-error shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground leading-tight mb-1">
                    {flaggedContent} Flagged Content
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Content requiring immediate review
                  </p>
                </div>
              </div>
            )}

            {reportsReceived > 0 && (
              <div className="flex items-start gap-3 p-3 bg-warning/5 border border-warning/20 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground leading-tight mb-1">
                    {reportsReceived} User Reports
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Community-reported issues
                  </p>
                </div>
              </div>
            )}

            {flaggedContent === 0 && reportsReceived === 0 && (
              <div className="flex items-center justify-center py-8 text-center">
                <div className="flex flex-col items-center gap-2">
                  <ShieldCheck className="h-8 w-8 text-success" />
                  <p className="text-sm font-medium text-foreground">All Clear</p>
                  <p className="text-xs text-muted-foreground">No flagged content or reports</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
