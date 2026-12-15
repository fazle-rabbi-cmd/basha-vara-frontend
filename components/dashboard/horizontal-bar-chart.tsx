import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface HorizontalBarChartItem {
  label: string;
  value: number;
  color: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}

const colorStyles = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-error',
  info: 'bg-blue-500',
  neutral: 'bg-muted-foreground',
};

const colorTextStyles = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-error',
  info: 'text-blue-500',
  neutral: 'text-muted-foreground',
};

interface HorizontalBarChartProps {
  title: string;
  description?: string;
  items: HorizontalBarChartItem[];
  maxBars?: number;
  showPercentage?: boolean;
  className?: string;
}

export function HorizontalBarChart({
  title,
  description,
  items,
  maxBars,
  showPercentage = true,
  className,
}: HorizontalBarChartProps) {
  const displayItems = maxBars ? items.slice(0, maxBars) : items;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const maxValue = Math.max(...items.map((item) => item.value));

  return (
    <Card className={cn('rounded-xl border-border/70 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold leading-tight">{title}</CardTitle>
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {displayItems.map((item) => {
            const percentage = maxValue > 0 ? (item.value / maxValue) * 100 : 0;
            const totalPercentage = total > 0 ? (item.value / total) * 100 : 0;

            return (
              <div key={item.label} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className={cn('h-2.5 w-2.5 rounded-full', colorStyles[item.color])} aria-hidden="true" />
                    {item.label}
                  </dt>
                  <dd className="text-sm font-semibold text-foreground leading-tight">
                    {item.value}
                    {showPercentage && total > 0 ? (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        ({Math.round(totalPercentage)}%)
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${item.label}: ${item.value}`}
                >
                  <span
                    className={cn('h-full rounded-full transition-all duration-500 ease-out', colorStyles[item.color])}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {maxBars && items.length > maxBars ? (
          <p className="mt-4 text-xs text-muted-foreground">
            Showing {maxBars} of {items.length} items
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
