import type { HealthSnapshot } from '@fittrack/shared';
import type { HealthProvider } from './types';

/**
 * The web has no health store. The browser tests stand one in — put on window by the test, and
 * only honoured in a test build — so the connect-and-sync flow can be exercised end to end.
 */
type Fake = { available: boolean; grant: boolean; snapshot: HealthSnapshot };

export function getHealthProvider(): HealthProvider | null {
  if (process.env.EXPO_PUBLIC_E2E !== '1') return null;
  const fake = (globalThis as unknown as { __E2E_HEALTH__?: Fake }).__E2E_HEALTH__;
  if (!fake) return null;
  return {
    name: 'Apple Health',
    isAvailable: async () => fake.available,
    requestAccess: async () => fake.grant,
    read: async () => fake.snapshot,
  };
}
