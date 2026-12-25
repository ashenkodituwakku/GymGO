import { describe, expect, it, vi } from 'vitest';

const [build] = Object.values(import.meta.glob(['../../../../scripts/pages-build.sh'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>);

const rule = async (account: string, limited: boolean) => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_ACCOUNT', account);
  vi.doMock('./limited', () => ({ LIMITED: limited }));
  return (await import('./accountRule')).ACCOUNT_OPTIONAL;
};

describe('whether GymGO needs an account', () => {
  it('gymgo.site is built to need one', () => {
    expect(build).toContain('EXPO_PUBLIC_ACCOUNT=required');
    expect(build).not.toContain('EXPO_PUBLIC_ACCOUNT=optional');
  });

  it('needs one while its server is on, and is open while it’s off, when nobody could sign in', async () => {
    expect(await rule('required', false)).toBe(false);
    expect(await rule('required', true)).toBe(true);
    expect(await rule('optional', false)).toBe(true);
  });
});
