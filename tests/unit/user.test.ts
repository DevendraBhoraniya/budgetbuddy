import { describe, expect, it } from 'vitest';
import { mapUser } from '@/utils/user';

describe('mapUser', () => {
  it('fills defaults for a minimal PocketBase record', () => {
    expect(mapUser({ id: 'u1' })).toEqual({
      id: 'u1',
      email: '',
      fullName: '',
      role: 'user',
      isActive: true,
      currency: 'INR',
      avatar: undefined,
      acceptedTermsVersion: '',
      acceptedTermsAt: undefined,
      ageConfirmed: false,
    });
  });

  it('preserves deactivated status and admin role', () => {
    const user = mapUser({ id: 'u2', name: 'A', role: 'admin', isActive: false, currency: 'USD' });
    expect(user.role).toBe('admin');
    expect(user.isActive).toBe(false);
    expect(user.currency).toBe('USD');
  });
});
