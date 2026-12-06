// Favourite Service connected to live backend API
import React from 'react';
import { Favourite } from '@/types';
import { apiClient } from '@/lib/api-client';

export const favouriteService = {
  // Get all favourites for tenant
  getFavouritesByTenant: async (tenantId: string): Promise<Favourite[]> => {
    const res = await apiClient.favourites.getMyFavourites({ limit: 100 });
    const properties = Array.isArray(res) ? res : res?.data || [];
    return properties.map((p) => ({
      id: `fav-${p.id}`,
      tenantId,
      propertyId: p.id,
      createdAt: p.createdAt,
    }));
  },

  // Add favourite
  addFavourite: async (tenantId: string, propertyId: string): Promise<Favourite> => {
    await apiClient.favourites.add(propertyId);
    const newFav: Favourite = {
      id: `fav-${propertyId}`,
      tenantId,
      propertyId,
      createdAt: new Date(),
    };
    return newFav;
  },

  // Remove favourite
  removeFavourite: async (tenantId: string, propertyId: string): Promise<boolean> => {
    await apiClient.favourites.remove(propertyId);
    return true;
  },

  // Toggle favourite
  toggleFavourite: async (tenantId: string, propertyId: string, currentStatus?: boolean): Promise<{ isFavourited: boolean }> => {
    if (currentStatus) {
      await favouriteService.removeFavourite(tenantId, propertyId);
      return { isFavourited: false };
    } else {
      await favouriteService.addFavourite(tenantId, propertyId);
      return { isFavourited: true };
    }
  },
};

export const useFavourites = (tenantId: string, userRole?: string) => {
  const [favourites, setFavourites] = React.useState<Favourite[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  const fetchFavourites = React.useCallback(async () => {
    if (!tenantId || userRole !== 'tenant') return [];
    setIsLoading(true);
    try {
      const data = await favouriteService.getFavouritesByTenant(tenantId);
      setFavourites(data);
      return data;
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, userRole]);

  const toggleFavourite = React.useCallback(async (propertyId: string) => {
    if (userRole !== 'tenant') {
      throw new Error('Only tenants can save favourites');
    }
    const isFav = favourites.some((f) => f.propertyId === propertyId);

    try {
      const result = await favouriteService.toggleFavourite(tenantId, propertyId, isFav);

      if (result.isFavourited) {
        const newFav: Favourite = {
          id: `fav-${propertyId}`,
          tenantId,
          propertyId,
          createdAt: new Date(),
        };
        setFavourites((prev) => [...prev, newFav]);
      } else {
        setFavourites((prev) => prev.filter((f) => f.propertyId !== propertyId));
      }
      return result;
    } catch (error: any) {
      // If add fails because already favorited, try removing instead
      if (error.message?.includes('already in your favourites') || error.statusCode === 409) {
        await favouriteService.removeFavourite(tenantId, propertyId);
        setFavourites((prev) => prev.filter((f) => f.propertyId !== propertyId));
        return { isFavourited: false };
      }
      // If remove fails because not favorited, try adding instead
      if (error.message?.includes('not in your favourites') || error.statusCode === 404) {
        await favouriteService.addFavourite(tenantId, propertyId);
        const newFav: Favourite = {
          id: `fav-${propertyId}`,
          tenantId,
          propertyId,
          createdAt: new Date(),
        };
        setFavourites((prev) => [...prev, newFav]);
        return { isFavourited: true };
      }
      throw error;
    }
  }, [favourites, tenantId, userRole]);

  const isFavourited = React.useCallback((propertyId: string): boolean => {
    return favourites.some((f) => f.propertyId === propertyId);
  }, [favourites]);

  return {
    favourites,
    isLoading,
    fetchFavourites,
    toggleFavourite,
    isFavourited,
  };
};
