import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface DashboardFetchErrorProps {
  message: string;
  onRetry: () => void;
  isRetrying?: boolean;
}

export function DashboardFetchError({
  message,
  onRetry,
  isRetrying = false,
}: DashboardFetchErrorProps) {
  return (
    <Card className="border-error/30" role="alert">
      <CardContent className="flex flex-col items-center p-8 text-center">
        <AlertCircle className="mb-3 h-10 w-10 text-error" aria-hidden="true" />
        <p className="mb-4 max-w-md text-sm font-medium text-foreground leading-relaxed">{message}</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isRetrying ? 'animate-spin' : ''}`} />
          {isRetrying ? 'Retrying...' : 'Try again'}
        </Button>
      </CardContent>
    </Card>
  );
}
