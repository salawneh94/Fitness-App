import { useMemo } from 'react';
import { recoveryMap, todayISO } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';

export function useRecovery() {
  const workouts = useAppStore((s) => s.workoutLogs);
  const sleep = useAppStore((s) => s.sleepHistory);
  const today = todayISO();
  return useMemo(() => recoveryMap(workouts, sleep, today), [workouts, sleep, today]);
}
