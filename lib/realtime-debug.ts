export const REALTIME_DEBUG_STORAGE_KEY = 'basha_vara_realtime_debug';

type RealtimeLogLevel = 'info' | 'warn' | 'error';

function isRealtimeDebugEnabled() {
  if (process.env.NODE_ENV !== 'production') return true;
  if (typeof window === 'undefined') return false;

  try {
    return window.localStorage.getItem(REALTIME_DEBUG_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function realtimeDebug(
  area: 'Socket' | 'Notifications',
  event: string,
  details?: Record<string, unknown>,
  level: RealtimeLogLevel = 'info',
) {
  if (!isRealtimeDebugEnabled()) return;

  const logger = level === 'error'
    ? console.error
    : level === 'warn'
      ? console.warn
      : console.info;

  logger(`[BashaVara:${area}] ${event}`, {
    time: new Date().toISOString(),
    ...details,
  });
}