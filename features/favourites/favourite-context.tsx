'use client';

import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import { Favourite } from '@/types';
import { favouriteService } from './favourite-service';
import { useAuth } from '@/features/auth/auth-context';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

interface FavouriteContextType {
  favourites: Favourite[];
  isLoading: boolean;
  fetchFavourites: () => Promise<void>;
  toggleFavourite: (propertyId: string) => Promise<{ isFavourited: boolean }>;
  isFavourited: (propertyId: string) => boolean;
}

const FavouriteContext = createContext<FavouriteContextType | undefined>(undefined);

export function FavouriteProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const userRole = user?.role;
  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchFavourites = useCallback(async () => {
    if (!userId || userRole !== 'tenant') {
      setFavourites([]);
      return;
    }
    setIsLoading(true);
    try {
      const data = await favouriteService.getFavouritesByTenant(userId);
      setFavourites(data);
    } catch (error) {
      console.error('Failed to fetch favourites:', error);
      setFavourites([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId, userRole]);

  const toggleFavourite = useCallback(async (propertyId: string) => {
    if (!userId || userRole !== 'tenant') {
      throw new Error('Only tenants can save favourites');
    }
    const isFav = favourites.some((f) => f.propertyId === propertyId);
    const updateFavouriteState = (isFavourited: boolean) => {
      setFavourites((previous) => {
        const alreadyFavourited = previous.some((favourite) => favourite.propertyId === propertyId);
        if (alreadyFavourited === isFavourited) return previous;
        if (!isFavourited) return previous.filter((favourite) => favourite.propertyId !== propertyId);
        return [...previous, {
          id: `fav-${propertyId}`,
          tenantId: userId,
          propertyId,
          createdAt: new Date(),
        }];
      });
    };

    updateFavouriteState(!isFav);

    try {
      const result = await favouriteService.toggleFavourite(userId, propertyId, isFav);
      updateFavouriteState(result.isFavourited);
      return result;
    } catch (error: any) {
      if (error.message?.includes('already in your favourites') || error.statusCode === 409) {
        updateFavouriteState(true);
        return { isFavourited: true };
      }
      if (error.message?.includes('not in your favourites') || error.statusCode === 404) {
        updateFavouriteState(false);
        return { isFavourited: false };
      }
      updateFavouriteState(isFav);
      throw error;
    }
  }, [favourites, userId, userRole]);

  const isFavourited = useCallback((propertyId: string): boolean => {
    return favourites.some((f) => f.propertyId === propertyId);
  }, [favourites]);

  useEffect(() => {
    fetchFavourites();
  }, [fetchFavourites]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (endpoint.includes('/favourites')) void fetchFavourites();
  }), [fetchFavourites]);

  return (
    <FavouriteContext.Provider
      value={{
        favourites,
        isLoading,
        fetchFavourites,
        toggleFavourite,
        isFavourited,
      }}
    >
      {children}
    </FavouriteContext.Provider>
  );
}

export function useFavourites() {
  const context = useContext(FavouriteContext);
  if (context === undefined) {
    throw new Error('useFavourites must be used within a FavouriteProvider');
  }
  return context;
}
