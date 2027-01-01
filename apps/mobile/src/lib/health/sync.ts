import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { describeMerge, mergeHealth } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { onSignOut, useAuthStore } from '@/store/useAuthStore';
import { getHealthProvider } from './provider';

/** Days read on the first sync, and on every one after — enough to cover a week away. */
const FIRST_SYNC_DAYS = 30;
const SYNC_DAYS = 10;
/** Coming back to the app syncs again, at most this often. */
export const AUTO_SYNC_MS = 60 * 60 * 1000;

/**
 * Whether this phone's health store is connected. Device-local: it's this phone's Apple Health or
 * Health Connect, and another phone signed in to the same account has its own.
 */
export const useHealthLink = create<{
  connected: boolean;
  lastSyncAt: string | null;
  lastResult: string | null;
  set: (patch: Partial<{ connected: boolean; lastSyncAt: string | null; lastResult: string | null }>) => void;
}>()(
  persist((set) => ({ connected: false, lastSyncAt: null, lastResult: null, set: (patch) => set(patch) }), {
    name: 'health-link',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ connected, lastSyncAt, lastResult }) => ({ connected, lastSyncAt, lastResult }),
  }),
);

// The health data is the phone owner's; the next account to sign in here may be someone else's.
// They connect again themselves if it's theirs.
onSignOut('after', () => {
  useHealthLink.setState({ connected: false, lastSyncAt: null, lastResult: null });
});

let running: Promise<string> | null = null;

/** Read the health store and add what's new to the app. Returns what was added, in words. */
export function syncHealth(): Promise<string> {
  running ??= (async () => {
    try {
      const provider = getHealthProvider();
      if (!provider) return 'Not available on this device.';
      const link = useHealthLink.getState();
      const account = useAuthStore.getState().session?.user.id;
      const snap = await provider.read(link.lastSyncAt ? SYNC_DAYS : FIRST_SYNC_DAYS);
      // Signed out (or switched account) while the phone was being read: this isn't theirs to get.
      if (useAuthStore.getState().session?.user.id !== account) return 'Signed out before the sync finished.';
      const app = useAppStore.getState();
      const merge = mergeHealth({ steps: app.stepsHistory, sleep: app.sleepHistory, weights: app.weightHistory, workouts: app.workoutLogs }, snap);
      for (const s of merge.steps) app.updateSteps(s.steps, s.date);
      for (const s of merge.sleep) app.updateSleep(s.hours, s.date);
      // Oldest first, so the profile's weight ends on the latest reading.
      for (const w of [...merge.weights].sort((a, b) => a.date.localeCompare(b.date))) app.updateWeight(w.weightKg, w.date);
      for (const w of merge.workouts) app.restoreWorkoutLog(w);
      const result = describeMerge(merge);
      useHealthLink.getState().set({ lastSyncAt: new Date().toISOString(), lastResult: result });
      return result;
    } catch {
      const result = `Couldn't read from ${getHealthProvider()?.name ?? 'Health'}. Check the app's access in its settings.`;
      useHealthLink.getState().set({ lastResult: result });
      return result;
    } finally {
      running = null;
    }
  })();
  return running;
}
