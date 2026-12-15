import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: string;
  variant?: 'default' | 'outline' | 'subtle';
  className?: string;
}

const statusConfig: Record<string, { color: string; label: string }> = {
  // Property status
  available: { color: 'success', label: 'Available' },
  published: { color: 'success', label: 'Published' },
  paused: { color: 'warning', label: 'Paused' },
  draft: { color: 'default', label: 'Draft' },
  rented: { color: 'primary', label: 'Rented' },
  archived: { color: 'error', label: 'Archived' },
  
  // Visit status
  pending: { color: 'warning', label: 'Pending' },
  requested: { color: 'warning', label: 'Requested' },
  accepted: { color: 'success', label: 'Accepted' },
  declined: { color: 'error', label: 'Declined' },
  completed: { color: 'success', label: 'Completed' },
  cancelled: { color: 'error', label: 'Cancelled' },
  expired: { color: 'default', label: 'Expired' },
  
  // Application status
  submitted: { color: 'default', label: 'Submitted' },
  under_review: { color: 'primary', label: 'Under Review' },
  shortlisted: { color: 'success', label: 'Shortlisted' },
  selected: { color: 'success', label: 'Selected' },
  rejected: { color: 'error', label: 'Rejected' },
  withdrawn: { color: 'error', label: 'Withdrawn' },
  
  // User status
  active: { color: 'success', label: 'Active' },
  suspended: { color: 'error', label: 'Suspended' },
  
  // Default
  unknown: { color: 'default', label: 'Unknown' },
};

const colorStyles: Record<string, { default: string; outline: string; subtle: string }> = {
  success: {
    default: 'bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 border-success-200',
    outline: 'text-success border-success-300 bg-transparent',
    subtle: 'bg-muted text-success',
  },
  warning: {
    default: 'bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 border-warning-200',
    outline: 'text-warning border-warning-300 bg-transparent',
    subtle: 'bg-muted text-warning',
  },
  error: {
    default: 'bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 border-error-200',
    outline: 'text-error border-error-300 bg-transparent',
    subtle: 'bg-muted text-error',
  },
  primary: {
    default: 'bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300 border-primary-200',
    outline: 'text-primary border-primary-300 bg-transparent',
    subtle: 'bg-muted text-primary',
  },
  default: {
    default: 'bg-muted-50 text-muted-700 dark:bg-muted-950 dark:text-muted-300 border-muted-200',
    outline: 'text-muted-foreground border-muted-300 bg-transparent',
    subtle: 'bg-muted text-muted-foreground',
  },
};

export function StatusBadge({ status, variant = 'default', className }: StatusBadgeProps) {
  const config = statusConfig[status.toLowerCase()] || statusConfig.unknown;
  const styles = colorStyles[config.color] || colorStyles.default;
  
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        styles[variant],
        className
      )}
    >
      {config.label}
    </span>
  );
}
