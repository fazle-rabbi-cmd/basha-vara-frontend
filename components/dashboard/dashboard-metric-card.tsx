import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DashboardMetricCardProps {
  label: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  href?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  className?: string;
}

const toneStyles = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success dark:text-success-foreground',
  warning: 'bg-warning/10 text-warning dark:text-warning-foreground',
  danger: 'bg-error/10 text-error dark:text-error-foreground',
  info: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  neutral: 'bg-muted text-muted-foreground',
};

export function DashboardMetricCard({
  label,
  value,
  description,
  icon: Icon,
  href,
  tone = 'primary',
  className,
}: DashboardMetricCardProps) {
  const content = (
    <Card
      className={cn(
        'h-full border-border/70 shadow-sm transition-all duration-200 ease-out motion-reduce:transition-none',
        href && 'group cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md',
        className,
      )}
    >
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl leading-none">
              {value}
            </p>
            {description ? (
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none',
              toneStyles[tone],
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-xl">
      {content}
    </Link>
  ) : content;
}
