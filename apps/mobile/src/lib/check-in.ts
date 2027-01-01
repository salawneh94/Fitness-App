import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CheckIn, WorkoutLogEntry } from '@fittrack/shared';
import { todayISO } from '@fittrack/shared';
import { onSignOut } from '@/store/useAuthStore';

/**
 * Today's check-in, kept on this phone until a workout is logged with it. Yesterday's is ignored:
 * how someone felt then says nothing about now.
 */
export const useCheckIn = create<{ date: string | null; answers: Partial<CheckIn>; score: number | null }>()(
  persist(() => ({ date: null as string | null, answers: {} as Partial<CheckIn>, score: null as number | null }), {
    name: 'check-in',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

onSignOut('after', () => {
  useCheckIn.setState({ date: null, answers: {}, score: null });
});

/** What a workout logged now should carry. Undefined when nobody checked in today. */
export function checkInForLog(light: boolean): WorkoutLogEntry['readiness'] {
  const { date, answers, score } = useCheckIn.getState();
  if (date !== todayISO() || score === null || !answers.sleep || !answers.soreness || !answers.energy) return undefined;
  return { score, sleep: answers.sleep, soreness: answers.soreness, energy: answers.energy, light };
}
