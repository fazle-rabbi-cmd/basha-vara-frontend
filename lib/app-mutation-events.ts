export const API_MUTATION_EVENT = 'app:api-mutation';

export interface ApiMutationDetail {
  endpoint: string;
  method: string;
  crossTab?: boolean;
}

const mutationChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('basha-vara-api-mutations')
  : null;

if (mutationChannel && typeof window !== 'undefined') {
  mutationChannel.onmessage = ({ data }: MessageEvent<ApiMutationDetail>) => {
    if (!data || typeof data.endpoint !== 'string' || typeof data.method !== 'string') return;
    window.dispatchEvent(new CustomEvent<ApiMutationDetail>(API_MUTATION_EVENT, {
      detail: { ...data, crossTab: true },
    }));
  };
}

export function emitApiMutation(endpoint: string, method: string, broadcast = true) {
  if (typeof window === 'undefined') return;

  const detail: ApiMutationDetail = { endpoint, method };
  window.dispatchEvent(new CustomEvent<ApiMutationDetail>(API_MUTATION_EVENT, { detail }));
  if (broadcast) mutationChannel?.postMessage(detail);
}

export function mutationMatchesResource(endpoint: string, resource: 'visits' | 'applications' | 'properties' | 'notifications' | 'admin'): boolean {
  const normalized = endpoint.toLowerCase();
  return normalized.includes(`/${resource}`) || normalized.startsWith(`/${resource}`);
}

export function subscribeToApiMutations(listener: (detail: ApiMutationDetail) => void) {
  if (typeof window === 'undefined') return () => undefined;

  const handleMutation = (event: Event) => {
    listener((event as CustomEvent<ApiMutationDetail>).detail);
  };

  window.addEventListener(API_MUTATION_EVENT, handleMutation);
  return () => window.removeEventListener(API_MUTATION_EVENT, handleMutation);
}