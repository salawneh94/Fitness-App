import type { CardioActivity, SleepEntry, StepsEntry, WeightEntry, WorkoutLogEntry } from './types';
import { toISODate } from './calc';

/** A cardio session recorded by the phone or a watch. */
export interface HealthWorkout {
  /** The platform's own id for it — a UUID on both iOS and Android. */
  id: string;
  date: string;
  activity: CardioActivity;
  durationMin: number;
  distanceKm?: number;
}

/** What was read from Apple Health or Health Connect, already in the app's terms. */
export interface HealthSnapshot {
  steps: StepsEntry[];
  sleep: SleepEntry[];
  weights: WeightEntry[];
  workouts: HealthWorkout[];
}

export interface HealthMerge {
  steps: StepsEntry[];
  sleep: SleepEntry[];
  weights: WeightEntry[];
  workouts: WorkoutLogEntry[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ACTIVITY_NAMES: Record<CardioActivity, string> = { run: 'Run', walk: 'Walk', cycle: 'Ride', row: 'Row', swim: 'Swim', other: 'Cardio' };

/**
 * What to take from Health, given what the app already has.
 *
 * - Steps: the phone counts them all day, so its count wins whenever it's higher.
 * - Sleep and weight: only for days with nothing logged. A number someone typed in is theirs.
 * - Workouts: cardio only (lifting is logged in the app, set by set), never twice — not the same
 *   record again, and not a session someone already logged by hand: same day, same kind, about
 *   the same length.
 */
export function mergeHealth(
  have: { steps: StepsEntry[]; sleep: SleepEntry[]; weights: WeightEntry[]; workouts: WorkoutLogEntry[] },
  snap: HealthSnapshot,
): HealthMerge {
  const stepsOn = new Map(have.steps.map((s) => [s.date, s.steps]));
  const steps = snap.steps.filter((s) => s.steps > 0 && s.steps > (stepsOn.get(s.date) ?? 0));
  const slept = new Set(have.sleep.filter((s) => s.hours > 0).map((s) => s.date));
  const sleep = snap.sleep.filter((s) => s.hours >= 0.5 && !slept.has(s.date));
  const weighed = new Set(have.weights.map((w) => w.date));
  const weights = snap.weights.filter((w) => w.weightKg > 0 && !weighed.has(w.date));

  const ids = new Set(have.workouts.map((w) => w.id.toLowerCase()));
  const workouts: WorkoutLogEntry[] = [];
  for (const h of snap.workouts) {
    if (!UUID.test(h.id) || ids.has(h.id.toLowerCase()) || h.durationMin < 1) continue;
    const loggedByHand = have.workouts.some(
      (w) => w.date === h.date && (w.cardio ?? []).some((c) => c.activity === h.activity && Math.abs(c.durationMin - h.durationMin) <= Math.max(3, h.durationMin * 0.2)),
    );
    if (loggedByHand) continue;
    workouts.push({
      id: h.id.toLowerCase(),
      date: h.date,
      workoutName: ACTIVITY_NAMES[h.activity],
      durationMin: Math.round(h.durationMin),
      cardio: [{ activity: h.activity, durationMin: Math.round(h.durationMin), ...(h.distanceKm ? { distanceKm: Math.round(h.distanceKm * 100) / 100 } : {}) }],
      notes: 'From Health',
    });
  }
  return { steps, sleep, weights, workouts };
}

/** "Added 12 days of steps, 5 nights of sleep and 2 runs." */
export function describeMerge(m: HealthMerge): string {
  const parts = [
    m.steps.length && `${m.steps.length} ${m.steps.length === 1 ? 'day' : 'days'} of steps`,
    m.sleep.length && `${m.sleep.length} ${m.sleep.length === 1 ? 'night' : 'nights'} of sleep`,
    m.weights.length && `${m.weights.length} ${m.weights.length === 1 ? 'weigh-in' : 'weigh-ins'}`,
    m.workouts.length && `${m.workouts.length} ${m.workouts.length === 1 ? 'workout' : 'workouts'}`,
  ].filter(Boolean) as string[];
  if (!parts.length) return 'Up to date — nothing new.';
  return `Added ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.`;
}

/**
 * Hours asleep per night from raw sleep intervals. A phone and a watch both record the same night,
 * so overlapping intervals are merged before they're added up; a night belongs to the day you woke.
 */
export function sleepByNight(intervals: { start: Date; end: Date; asleep: boolean }[]): SleepEntry[] {
  const byDay = new Map<string, { start: number; end: number }[]>();
  for (const i of intervals) {
    if (!i.asleep || i.end <= i.start) continue;
    const day = toISODate(i.end);
    const list = byDay.get(day) ?? [];
    list.push({ start: i.start.getTime(), end: i.end.getTime() });
    byDay.set(day, list);
  }
  const out: SleepEntry[] = [];
  for (const [date, list] of byDay) {
    list.sort((a, b) => a.start - b.start);
    let total = 0;
    let cur = { ...list[0] };
    for (const x of list.slice(1)) {
      if (x.start <= cur.end) cur.end = Math.max(cur.end, x.end);
      else {
        total += cur.end - cur.start;
        cur = { ...x };
      }
    }
    total += cur.end - cur.start;
    out.push({ date, hours: Math.round((total / 3_600_000) * 10) / 10 });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** The last reading of each day. */
export function weightByDay(readings: { time: Date; kg: number }[]): WeightEntry[] {
  const byDay = new Map<string, { time: number; kg: number }>();
  for (const r of readings) {
    const day = toISODate(r.time);
    const prev = byDay.get(day);
    if (!prev || r.time.getTime() > prev.time) byDay.set(day, { time: r.time.getTime(), kg: r.kg });
  }
  return [...byDay.entries()].map(([date, r]) => ({ date, weightKg: Math.round(r.kg * 10) / 10 })).sort((a, b) => a.date.localeCompare(b.date));
}
