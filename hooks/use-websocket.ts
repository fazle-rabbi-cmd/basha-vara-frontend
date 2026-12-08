import { useEffect, useState, useCallback } from 'react';
import { webSocketService } from '@/lib/websocket';
import { useAuth } from '@/features/auth/auth-context';
import { realtimeDebug } from '@/lib/realtime-debug';

export function useWebSocket() {
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(() => webSocketService.isConnected());

  useEffect(() => {
    if (!user?.id) {
      realtimeDebug('Socket', 'no authenticated user; disconnecting');
      webSocketService.disconnect();
      return;
    }

    const connect = () => {
      const token = localStorage.getItem('basha_vara_token');
      if (!token) {
        realtimeDebug('Socket', 'auth token missing; refusing socket connection', undefined, 'warn');
        webSocketService.disconnect();
        setIsConnected(false);
        return;
      }
      realtimeDebug('Socket', 'authenticated session ready; connecting');
      webSocketService.connect(user.id, token);
      setIsConnected(webSocketService.isConnected());
    };

    connect();

    const handleConnect = () => {
      realtimeDebug('Socket', 'connection state updated', { connected: true });
      setIsConnected(true);
    };
    const handleDisconnect = () => {
      realtimeDebug('Socket', 'connection state updated', { connected: false }, 'warn');
      setIsConnected(false);
    };
    const handleConnectError = () => setIsConnected(false);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        realtimeDebug('Socket', 'tab visible; checking connection');
        connect();
      }
    };

    webSocketService.onConnect(handleConnect);
    webSocketService.onDisconnect(handleDisconnect);
    webSocketService.onConnectError(handleConnectError);
    window.addEventListener('online', connect);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      webSocketService.offConnect(handleConnect);
      webSocketService.offDisconnect(handleDisconnect);
      webSocketService.offConnectError(handleConnectError);
      window.removeEventListener('online', connect);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user?.id]);

  const sendMessage = useCallback((data: {
    senderId: string;
    receiverId: string;
    propertyId?: string;
    content: string;
    messageType: string;
  }) => {
    webSocketService.sendMessage(data);
  }, []);

  const markAsRead = useCallback((data: { senderId: string; propertyId?: string }) => {
    webSocketService.markAsRead(data);
  }, []);

  return { isConnected: Boolean(user?.id) && isConnected, sendMessage, markAsRead };
}
