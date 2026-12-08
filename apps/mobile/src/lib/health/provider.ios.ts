import {
  CategoryValueSleepAnalysis,
  WorkoutActivityType,
  isHealthDataAvailableAsync,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsCollectionForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';
import { Linking } from 'react-native';
import type { CardioActivity, HealthWorkout } from '@fittrack/shared';
import { sleepByNight, toISODate, weightByDay } from '@fittrack/shared';
import type { HealthProvider } from './types';

const READ = [
  'HKQuantityTypeIdentifierStepCount',
  'HKCategoryTypeIdentifierSleepAnalysis',
  'HKQuantityTypeIdentifierBodyMass',
  'HKWorkoutTypeIdentifier',
] as const;

const ACTIVITY: Partial<Record<WorkoutActivityType, CardioActivity>> = {
  [WorkoutActivityType.running]: 'run',
  [WorkoutActivityType.walking]: 'walk',
  [WorkoutActivityType.hiking]: 'walk',
  [WorkoutActivityType.cycling]: 'cycle',
  [WorkoutActivityType.rowing]: 'row',
  [WorkoutActivityType.swimming]: 'swim',
  [WorkoutActivityType.elliptical]: 'other',
  [WorkoutActivityType.stairClimbing]: 'other',
  [WorkoutActivityType.highIntensityIntervalTraining]: 'other',
};
const ASLEEP = new Set<number>([
  CategoryValueSleepAnalysis.asleepUnspecified,
  CategoryValueSleepAnalysis.asleepCore,
  CategoryValueSleepAnalysis.asleepDeep,
  CategoryValueSleepAnalysis.asleepREM,
]);

function startOfDay(daysAgo: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d;
}

const provider: HealthProvider = {
  name: 'Apple Health',
  isAvailable: () => isHealthDataAvailableAsync(),
  requestAccess: () => requestAuthorization({ toRead: READ }),
  openSettings: () => Linking.openURL('x-apple-health://').catch(() => Linking.openSettings()),

  async read(days) {
    const from = startOfDay(days);
    const filter = { date: { startDate: from, endDate: new Date() } };

    // Steps: HealthKit's own daily totals, which already de-duplicate phone and watch.
    const daily = await queryStatisticsCollectionForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], from, { day: 1 }, { filter, unit: 'count' });
    const steps = daily
      .filter((d) => d.startDate && d.sumQuantity && d.sumQuantity.quantity > 0)
      .map((d) => ({ date: toISODate(d.startDate!), steps: Math.round(d.sumQuantity!.quantity) }));

    // Sleep: from a day earlier, so the night before the first day is whole.
    const sleepSamples = await queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', { limit: 0, filter: { date: { startDate: startOfDay(days + 1), endDate: new Date() } } });
    const sleep = sleepByNight(sleepSamples.map((s) => ({ start: s.startDate, end: s.endDate, asleep: ASLEEP.has(Number(s.value)) })))
      .filter((n) => n.date >= toISODate(from));

    const weightSamples = await queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { limit: 0, unit: 'kg', filter });
    const weights = weightByDay(weightSamples.map((s) => ({ time: s.endDate, kg: s.quantity })));

    const workoutSamples = await queryWorkoutSamples({ limit: 0, filter });
    const workouts: HealthWorkout[] = [];
    for (const w of workoutSamples) {
      const activity = ACTIVITY[w.workoutActivityType];
      if (!activity) continue; // strength sessions are logged in the app, set by set
      const km = w.totalDistance ? (w.totalDistance.unit === 'mi' ? w.totalDistance.quantity * 1.609344 : w.totalDistance.unit === 'm' ? w.totalDistance.quantity / 1000 : w.totalDistance.quantity) : undefined;
      workouts.push({
        id: w.uuid,
        date: toISODate(w.startDate),
        activity,
        durationMin: (w.endDate.getTime() - w.startDate.getTime()) / 60000,
        distanceKm: km && km > 0 ? km : undefined,
      });
    }
    return { steps, sleep, weights, workouts };
  },
};

export const getHealthProvider = (): HealthProvider | null => provider;
