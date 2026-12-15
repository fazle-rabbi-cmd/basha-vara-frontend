import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardDistribution } from '@/components/dashboard/dashboard-distribution';

describe('DashboardDistribution', () => {
  it('renders accessible text labels and percentages from verified counts', () => {
    render(
      <DashboardDistribution
        title="Property Inventory Status"
        description="Current listing states"
        items={[
          { label: 'Published', value: 3, color: 'success' },
          { label: 'Draft', value: 1, color: 'neutral' },
        ]}
      />,
    );

    expect(screen.getByRole('img', { name: /Property Inventory Status: Published 3, Draft 1/ })).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('(75%)')).toBeInTheDocument();
    expect(screen.getByText('(25%)')).toBeInTheDocument();
  });

  it('renders zero totals without percentages', () => {
    render(
      <DashboardDistribution
        title="Empty Distribution"
        items={[
          { label: 'None', value: 0, color: 'neutral' },
        ]}
      />,
    );

    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.queryByText('(0%)')).not.toBeInTheDocument();
  });
});
