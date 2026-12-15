'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Network } from '@capacitor/network';

export type PlatformType = 'ios' | 'android' | 'web';

export interface PlatformContextType {
  isNative: boolean;
  platform: PlatformType;
  isMobile: boolean;
  isDesktop: boolean;
  isOnline: boolean;
  connectionType: string;
  triggerHaptic: (style?: ImpactStyle) => Promise<void>;
}

const PlatformContext = createContext<PlatformContextType | undefined>(undefined);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState({
    isNative: false,
    platform: 'web' as PlatformType,
    isMobile: false,
    isOnline: true,
    connectionType: 'unknown',
  });

  const { isNative, platform, isMobile, isOnline, connectionType } = state;

  // Detect platform and screen size
  useEffect(() => {
    const native = Capacitor.isNativePlatform();
    const plat = Capacitor.getPlatform() as PlatformType;
    const mobileWidth = window.innerWidth < 768;

    setState(prev => ({
      ...prev,
      isNative: native,
      platform: plat || (native ? 'android' : 'web'),
      isMobile: native || mobileWidth,
    }));

    const checkScreen = () => {
      const mobileWidth = window.innerWidth < 768;
      setState(prev => ({ ...prev, isMobile: native || mobileWidth }));
    };

    window.addEventListener('resize', checkScreen);

    // Network status listener
    let networkListener: { remove: () => void } | null = null;
    const initNetwork = async () => {
      try {
        const status = await Network.getStatus();
        setState(prev => ({
          ...prev,
          isOnline: status.connected,
          connectionType: status.connectionType,
        }));

        networkListener = await Network.addListener('networkStatusChange', (s) => {
          setState(prev => ({
            ...prev,
            isOnline: s.connected,
            connectionType: s.connectionType,
          }));
        });
      } catch {
        // Fallback for standard browser
        if (typeof window !== 'undefined' && 'onLine' in navigator) {
          setState(prev => ({ ...prev, isOnline: navigator.onLine }));
          const handleOnline = () => setState(prev => ({ ...prev, isOnline: true }));
          const handleOffline = () => setState(prev => ({ ...prev, isOnline: false }));
          window.addEventListener('online', handleOnline);
          window.addEventListener('offline', handleOffline);
        }
      }
    };

    initNetwork();

    return () => {
      window.removeEventListener('resize', checkScreen);
      if (networkListener) {
        networkListener.remove();
      }
    };
  }, []);

  // Safe Haptic feedback trigger
  const triggerHaptic = useCallback(async (style: ImpactStyle = ImpactStyle.Light) => {
    if (Capacitor.isNativePlatform()) {
      try {
        await Haptics.impact({ style });
      } catch {
        // Ignore haptics error if unsupported
      }
    } else if (typeof window !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        const duration = style === ImpactStyle.Heavy ? 25 : style === ImpactStyle.Medium ? 15 : 8;
        navigator.vibrate(duration);
      } catch {
        // Ignore vibration error
      }
    }
  }, []);

  const isDesktop = !isMobile && !isNative;

  return (
    <PlatformContext.Provider
      value={{
        isNative,
        platform,
        isMobile,
        isDesktop,
        isOnline,
        connectionType,
        triggerHaptic,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform(): PlatformContextType {
  const context = useContext(PlatformContext);
  if (!context) {
    // Graceful fallback if called outside provider
    const isNat = typeof window !== 'undefined' ? Capacitor.isNativePlatform() : false;
    const mobileWidth = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    return {
      isNative: isNat,
      platform: (typeof window !== 'undefined' ? (Capacitor.getPlatform() as PlatformType) : 'web') || 'web',
      isMobile: isNat || mobileWidth,
      isDesktop: !isNat && !mobileWidth,
      isOnline: typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true,
      connectionType: 'unknown',
      triggerHaptic: async () => {},
    };
  }
  return context;
}

