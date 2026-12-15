import { describe, expect, it } from 'vitest';
import { mutationMatchesResource } from '@/lib/app-mutation-events';

describe('mutationMatchesResource', () => {
  it('matches only the requested resource family', () => {
    expect(mutationMatchesResource('/me/visits/visit-1', 'visits')).toBe(true);
    expect(mutationMatchesResource('/me/applications/app-1', 'applications')).toBe(true);
    expect(mutationMatchesResource('/properties/property-1', 'properties')).toBe(true);
    expect(mutationMatchesResource('/notifications', 'notifications')).toBe(true);

    expect(mutationMatchesResource('/me/visits/visit-1', 'applications')).toBe(false);
    expect(mutationMatchesResource('/admin/users/user-1', 'properties')).toBe(false);
  });
});
