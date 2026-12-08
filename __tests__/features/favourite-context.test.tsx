import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FavouriteProvider, useFavourites } from '@/features/favourites/favourite-context';

const { mockFavouriteService } = vi.hoisted(() => ({
  mockFavouriteService: {
    getFavouritesByTenant: vi.fn(),
    toggleFavourite: vi.fn(),
    removeFavourite: vi.fn(),
    addFavourite: vi.fn(),
  },
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'tenant-1', role: 'tenant' } }),
}));

vi.mock('@/features/favourites/favourite-service', () => ({
  favouriteService: mockFavouriteService,
}));

function FavouriteState({ name }: { name: string }) {
  const { favourites, isFavourited, toggleFavourite } = useFavourites();

  return (
    <div>
      <output data-testid={`${name}-count`}>{favourites.length}</output>
      <output data-testid={`${name}-saved`}>{String(isFavourited('property-1'))}</output>
      <button type="button" onClick={() => void toggleFavourite('property-1')}>Toggle {name}</button>
    </div>
  );
}

describe('FavouriteProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFavouriteService.getFavouritesByTenant.mockResolvedValue([]);
    mockFavouriteService.toggleFavourite.mockResolvedValue({ isFavourited: true });
  });

  it('updates all consumers optimistically when a property is saved', async () => {
    render(
      <FavouriteProvider>
        <FavouriteState name="card" />
        <FavouriteState name="dashboard" />
      </FavouriteProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('card-count')).toHaveTextContent('0'));
    fireEvent.click(screen.getByRole('button', { name: 'Toggle card' }));

    expect(screen.getByTestId('card-count')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-count')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-saved')).toHaveTextContent('true');

    await waitFor(() => expect(mockFavouriteService.toggleFavourite).toHaveBeenCalledWith(
      'tenant-1', 'property-1', false,
    ));
  });

  it('keeps the save state when the API reports an existing favorite', async () => {
    mockFavouriteService.toggleFavourite.mockRejectedValue({ statusCode: 409 });
    render(
      <FavouriteProvider>
        <FavouriteState name="card" />
      </FavouriteProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('card-count')).toHaveTextContent('0'));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Toggle card' }));
    });

    expect(screen.getByTestId('card-saved')).toHaveTextContent('true');
    expect(screen.getByTestId('card-count')).toHaveTextContent('1');
  });
});