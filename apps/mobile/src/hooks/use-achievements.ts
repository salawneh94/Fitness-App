import { useMemo } from 'react';
import { achievements } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';

export function useAchievements() {
  const workouts = useAppStore((s) => s.workoutLogs);
  const food = useAppStore((s) => s.foodEntries);
  const sleep = useAppStore((s) => s.sleepHistory);
  const steps = useAppStore((s) => s.stepsHistory);
  const weights = useAppStore((s) => s.weightHistory);
  const profileWeightKg = useAppStore((s) => s.profile?.weightKg ?? 0);
  return useMemo(() => achievements({ workouts, food, sleep, steps, weights, profileWeightKg }), [workouts, food, sleep, steps, weights, profileWeightKg]);
}
