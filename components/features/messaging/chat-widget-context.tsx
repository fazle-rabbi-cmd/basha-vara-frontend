'use client';

import { createContext, useContext, ReactNode, useState, useCallback } from 'react';

interface ChatWidgetContextType {
  openChat: (userId: string, propertyId?: string) => void;
  openInbox: () => void;
  unreadCount: number;
  setUnreadCount: (count: number) => void;
}

const ChatWidgetContext = createContext<ChatWidgetContextType | undefined>(undefined);

export function ChatWidgetProvider({ children }: { children: ReactNode }) {
  const [unreadCount, setUnreadCount] = useState(0);

  const openChat = useCallback((userId: string, propertyId?: string) => {
    // Dispatch a custom event that the chat widget will listen to
    const event = new CustomEvent('openChatWidget', { detail: { userId, propertyId } });
    window.dispatchEvent(event);
  }, []);

  const openInbox = useCallback(() => {
    window.dispatchEvent(new CustomEvent('openChatWidget', { detail: {} }));
  }, []);

  return (
    <ChatWidgetContext.Provider value={{ openChat, openInbox, unreadCount, setUnreadCount }}>
      {children}
    </ChatWidgetContext.Provider>
  );
}

export function useChatWidget() {
  const context = useContext(ChatWidgetContext);
  if (!context) {
    throw new Error('useChatWidget must be used within ChatWidgetProvider');
  }
  return context;
}
