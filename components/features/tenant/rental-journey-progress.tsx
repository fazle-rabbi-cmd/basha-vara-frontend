'use client';

import { Heart, Calendar, FileText, Key, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RentalJourneyStep {
  id: 'saved' | 'visits' | 'applications' | 'lease';
  label: string;
  icon: typeof Heart;
  count: number;
  isCompleted: boolean;
  isActive: boolean;
}

interface RentalJourneyProgressProps {
  savedCount: number;
  pendingVisitsCount: number;
  pendingApplicationsCount: number;
  hasActiveLease: boolean;
  className?: string;
}

export function RentalJourneyProgress({
  savedCount,
  pendingVisitsCount,
  pendingApplicationsCount,
  hasActiveLease,
  className,
}: RentalJourneyProgressProps) {
  const steps: RentalJourneyStep[] = [
    {
      id: 'saved',
      label: 'Saved',
      icon: Heart,
      count: savedCount,
      isCompleted: savedCount > 0,
      isActive: savedCount > 0 && pendingVisitsCount === 0 && pendingApplicationsCount === 0 && !hasActiveLease,
    },
    {
      id: 'visits',
      label: 'Visits',
      icon: Calendar,
      count: pendingVisitsCount,
      isCompleted: pendingVisitsCount > 0 || pendingApplicationsCount > 0 || hasActiveLease,
      isActive: pendingVisitsCount > 0 && pendingApplicationsCount === 0 && !hasActiveLease,
    },
    {
      id: 'applications',
      label: 'Applications',
      icon: FileText,
      count: pendingApplicationsCount,
      isCompleted: pendingApplicationsCount > 0 || hasActiveLease,
      isActive: pendingApplicationsCount > 0 && !hasActiveLease,
    },
    {
      id: 'lease',
      label: 'Lease',
      icon: Key,
      count: hasActiveLease ? 1 : 0,
      isCompleted: hasActiveLease,
      isActive: hasActiveLease,
    },
  ];

  return (
    <div className={cn('rounded-2xl border border-border/70 bg-card p-4 sm:p-6 shadow-sm', className)}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Rental Journey</h3>
        <span className="text-xs text-muted-foreground">
          {steps.filter((s) => s.isCompleted).length} of {steps.length} steps
        </span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isLast = index === steps.length - 1;
          return (
            <div key={step.id} className="flex-1 flex items-center">
              <div className="flex-1 flex flex-col items-center">
                <div
                  className={cn(
                    'relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border-2 transition-all duration-200 ease-out motion-reduce:transition-none',
                    step.isCompleted
                      ? 'border-primary bg-primary text-primary-foreground'
                      : step.isActive
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-muted text-muted-foreground',
                  )}
                >
                  {step.isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                  {step.count > 0 && !step.isCompleted && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                      {step.count > 9 ? '9+' : step.count}
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    'mt-2 text-[10px] sm:text-xs font-medium transition-colors',
                    step.isCompleted || step.isActive ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </span>
              </div>
              {!isLast && (
                <div
                  className={cn(
                    'mx-1 h-0.5 flex-1 transition-colors duration-200 ease-out motion-reduce:transition-none',
                    step.isCompleted ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
