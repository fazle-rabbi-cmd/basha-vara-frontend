import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocationAutocomplete } from '@/components/shared/location-autocomplete';

const { getLocationSuggestions } = vi.hoisted(() => ({
  getLocationSuggestions: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    properties: {
      getLocationSuggestions,
    },
  },
}));

describe('LocationAutocomplete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocationSuggestions.mockResolvedValue([]);
  });

  it('supports keyboard navigation and selection of suggestions', async () => {
    const user = userEvent.setup();
    getLocationSuggestions.mockResolvedValue([
      { value: 'Dhaka', context: 'District' },
    ]);

    function DistrictHarness() {
      const [district, setDistrict] = useState('');
      return (
        <>
          <LocationAutocomplete
            label="District"
            level="district"
            value={district}
            onChange={setDistrict}
          />
          <output>{district}</output>
        </>
      );
    }

    render(<DistrictHarness />);

    const input = screen.getByRole('combobox', { name: 'District' });
    await user.type(input, 'Dha');

    const option = await screen.findByRole('option', { name: /Dhaka District/ });
    await waitFor(() => expect(getLocationSuggestions).toHaveBeenCalledWith({
      level: 'district',
      query: 'Dha',
      district: undefined,
      city: undefined,
    }));

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByText('Dhaka', { selector: 'output' })).toBeInTheDocument();
    expect(option).not.toBeVisible();
  });

  it('keeps preferred areas as separate removable values and accepts custom entries', async () => {
    const user = userEvent.setup();

    function AreaHarness() {
      const [areas, setAreas] = useState('Dhanmondi');
      return (
        <>
          <LocationAutocomplete
            label="Preferred Areas"
            level="area"
            value={areas}
            onChange={setAreas}
            parentValue="Dhaka"
            districtValue="Dhaka"
          />
          <output>{areas}</output>
        </>
      );
    }

    render(<AreaHarness />);

    const input = screen.getByRole('combobox', { name: 'Preferred Areas' });
    await user.type(input, 'Gulshan');
    await user.keyboard('{Enter}');
    expect(screen.getByText('Dhanmondi, Gulshan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Dhanmondi' }));
    expect(screen.getByText('Gulshan', { selector: 'output' })).toBeInTheDocument();
  });
});