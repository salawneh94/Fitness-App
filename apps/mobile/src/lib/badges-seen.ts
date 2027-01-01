import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Which badges this person has already been told about on this phone. The badges themselves are
 * worked out from the logs; this only keeps the same one from being announced twice. Kept per
 * account: for an account this phone hasn't seen, everything already earned counts as old news.
 */
export const useBadgesSeen = create<{ userId: string | null; seen: string[] }>()(
  persist(() => ({ userId: null as string | null, seen: [] as string[] }), {
    name: 'badges-seen',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

export const markBadgesSeen = (ids: string[]) => useBadgesSeen.setState((s) => ({ seen: [...new Set([...s.seen, ...ids])] }));
