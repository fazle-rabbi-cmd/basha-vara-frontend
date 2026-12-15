import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DashboardListToolbar } from '@/components/dashboard/dashboard-list-toolbar';
import { DashboardFetchError } from '@/components/dashboard/dashboard-fetch-error';

describe('dashboard foundation components', () => {
  it('handles search, refresh, and filter actions accessibly', () => {
    const onSearchChange = vi.fn();
    const onRefresh = vi.fn();

    render(
      <DashboardListToolbar
        searchValue="dhaka"
        onSearchChange={onSearchChange}
        searchPlaceholder="Search visit requests"
        filters={<button type="button">Pending</button>}
        onRefresh={onRefresh}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Search visit requests'), {
      target: { value: 'uttara' },
    });
    expect(onSearchChange).toHaveBeenCalledWith('uttara');

    fireEvent.click(screen.getByRole('button', { name: 'Refresh results' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Pending' })).toBeInTheDocument();
  });

  it('renders a retryable fetch error state', () => {
    const onRetry = vi.fn();

    render(
      <DashboardFetchError
        message="Failed to load visit requests"
        onRetry={onRetry}
        isRetrying={false}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load visit requests');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
