import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export interface DashboardDistributionItem {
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

interface DashboardDistributionProps {
  title: string;
  description?: string;
  items: DashboardDistributionItem[];
}

export function DashboardDistribution({
  title,
  description,
  items,
}: DashboardDistributionProps) {
  const total = items.reduce((sum, item) => sum + item.value, 0);

  return (
    <Card className="rounded-xl border-border/70 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold leading-tight">{title}</CardTitle>
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent>
        <div
          className="mb-5 flex h-3 overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={`${title}: ${items.map((item) => `${item.label} ${item.value}`).join(', ')}`}
        >
          {items.map((item) => (
            <span
              key={item.label}
              className={colorStyles[item.color]}
              style={{ width: total > 0 ? `${(item.value / total) * 100}%` : '0%' }}
              title={`${item.label}: ${item.value}`}
            />
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-1">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className={`h-2.5 w-2.5 rounded-full ${colorStyles[item.color]}`} aria-hidden="true" />
                {item.label}
              </dt>
              <dd className="text-sm font-semibold text-foreground leading-tight">
                {item.value}
                {total > 0 ? (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({Math.round((item.value / total) * 100)}%)
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
