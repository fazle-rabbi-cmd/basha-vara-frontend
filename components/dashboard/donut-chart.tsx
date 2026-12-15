import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface DonutChartItem {
  label: string;
  value: number;
  color: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}

const colorStyles = {
  primary: '#0d9488',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#3b82f6',
  neutral: '#64748b',
};

const colorClasses = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-error',
  info: 'bg-blue-500',
  neutral: 'bg-muted-foreground',
};

interface DonutChartProps {
  title: string;
  description?: string;
  items: DonutChartItem[];
  size?: number;
  strokeWidth?: number;
  showPercentage?: boolean;
  className?: string;
}

export function DonutChart({
  title,
  description,
  items,
  size = 160,
  strokeWidth = 24,
  showPercentage = true,
  className,
}: DonutChartProps) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  const segments = items.map((item) => {
    const percent = total > 0 ? item.value / total : 0;
    const strokeDasharray = `${percent * circumference} ${circumference}`;
    const strokeDashoffset = -accumulatedPercent * circumference;
    accumulatedPercent += percent;

    return {
      ...item,
      percent,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <Card className={cn('rounded-xl border-border/70 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold leading-tight">{title}</CardTitle>
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-6">
          <div className="relative" style={{ width: size, height: size }}>
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="transform -rotate-90"
              role="img"
              aria-label={`${title}: ${items.map((item) => `${item.label} ${item.value}`).join(', ')}`}
            >
              {segments.map((segment) => (
                <circle
                  key={segment.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={colorStyles[segment.color]}
                  strokeWidth={strokeWidth}
                  strokeDasharray={segment.strokeDasharray}
                  strokeDashoffset={segment.strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
              ))}
            </svg>

            {total > 0 ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <span className="text-2xl font-bold text-foreground">{total}</span>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
              </div>
            ) : null}
          </div>

          <dl className="w-full grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-1">
            {segments.map((segment) => (
              <div key={segment.label} className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className={cn('h-2.5 w-2.5 rounded-full', colorClasses[segment.color])} aria-hidden="true" />
                  {segment.label}
                </dt>
                <dd className="text-sm font-semibold text-foreground leading-tight">
                  {segment.value}
                  {showPercentage ? (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      ({Math.round(segment.percent * 100)}%)
                    </span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}
