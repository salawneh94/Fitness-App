import { ExerciseType, SleepStageType, aggregateRecord, getSdkStatus, initialize, openHealthConnectSettings, readRecords, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect';
import type { CardioActivity, HealthWorkout } from '@fittrack/shared';
import { sleepByNight, toISODate, weightByDay } from '@fittrack/shared';
import type { HealthProvider } from './types';

const PERMISSIONS = (['Steps', 'SleepSession', 'Weight', 'ExerciseSession', 'Distance'] as const).map((recordType) => ({ accessType: 'read' as const, recordType }));

const ACTIVITY: Record<number, CardioActivity> = {
  [ExerciseType.RUNNING]: 'run',
  [ExerciseType.RUNNING_TREADMILL]: 'run',
  [ExerciseType.WALKING]: 'walk',
  [ExerciseType.HIKING]: 'walk',
  [ExerciseType.BIKING]: 'cycle',
  [ExerciseType.BIKING_STATIONARY]: 'cycle',
  [ExerciseType.ROWING]: 'row',
  [ExerciseType.ROWING_MACHINE]: 'row',
  [ExerciseType.SWIMMING_POOL]: 'swim',
  [ExerciseType.SWIMMING_OPEN_WATER]: 'swim',
  [ExerciseType.ELLIPTICAL]: 'other',
  [ExerciseType.STAIR_CLIMBING]: 'other',
  [ExerciseType.STAIR_CLIMBING_MACHINE]: 'other',
  [ExerciseType.HIGH_INTENSITY_INTERVAL_TRAINING]: 'other',
};
const AWAKE = new Set<number>([SleepStageType.AWAKE, SleepStageType.OUT_OF_BED]);

function startOfDay(daysAgo: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d;
}
const between = (start: Date, end: Date) => ({ operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() });

/** Every page of a read. */
async function readAll<T extends Parameters<typeof readRecords>[0]>(type: T, start: Date) {
  const out: Awaited<ReturnType<typeof readRecords<T>>>['records'] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, { timeRangeFilter: between(start, new Date()), pageToken });
    out.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return out;
}

let ready: Promise<boolean> | null = null;
const init = () => (ready ??= initialize());

const provider: HealthProvider = {
  name: 'Health Connect',
  async isAvailable() {
    return (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE;
  },
  async requestAccess() {
    if (!(await init())) return false;
    const granted = await requestPermission(PERMISSIONS);
    return granted.length > 0;
  },
  openSettings: () => openHealthConnectSettings(),

  async read(days) {
    await init();
    // Steps, a day at a time: Health Connect's totals de-duplicate the phone and a watch.
    const steps = [];
    for (let i = days; i >= 0; i--) {
      const start = startOfDay(i);
      const end = i === 0 ? new Date() : startOfDay(i - 1);
      const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(start, end) });
      if (r.COUNT_TOTAL > 0) steps.push({ date: toISODate(start), steps: Math.round(r.COUNT_TOTAL) });
    }

    const sessions = await readAll('SleepSession', startOfDay(days + 1));
    const intervals = sessions.flatMap((s) =>
      s.stages?.length
        ? s.stages.map((st) => ({ start: new Date(st.startTime), end: new Date(st.endTime), asleep: !AWAKE.has(st.stage) }))
        : [{ start: new Date(s.startTime), end: new Date(s.endTime), asleep: true }],
    );
    const sleep = sleepByNight(intervals).filter((n) => n.date >= toISODate(startOfDay(days)));

    const weighIns = await readAll('Weight', startOfDay(days));
    const weights = weightByDay(weighIns.map((w) => ({ time: new Date(w.time), kg: w.weight.inKilograms })));

    const exercise = await readAll('ExerciseSession', startOfDay(days));
    const workouts: HealthWorkout[] = [];
    for (const e of exercise) {
      const activity = ACTIVITY[e.exerciseType];
      if (!activity || !e.metadata?.id) continue;
      const start = new Date(e.startTime);
      const end = new Date(e.endTime);
      const distance = await aggregateRecord({ recordType: 'Distance', timeRangeFilter: between(start, end) }).catch(() => null);
      const km = distance?.DISTANCE?.inKilometers;
      workouts.push({ id: e.metadata.id, date: toISODate(start), activity, durationMin: (end.getTime() - start.getTime()) / 60000, distanceKm: km && km > 0 ? km : undefined });
    }
    return { steps, sleep, weights, workouts };
  },
};

export const getHealthProvider = (): HealthProvider | null => provider;
