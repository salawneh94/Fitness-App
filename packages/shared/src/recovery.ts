import type { CardioEntry, Exercise, SleepEntry, WorkoutLogEntry } from './types';
import { findExercise } from './data/exercises';
import { MUSCLES, MUSCLE_LABELS, muscleShare, musclesFor, type Muscle } from './muscles';
import { countedSets } from './sets';
import { addDaysISO, parseISODate } from './calc';

/** ready: train it. nearly: ready tomorrow. tired: two days or more to go. */
export type RecoveryStatus = 'ready' | 'nearly' | 'tired';

export interface MuscleRecovery {
  muscle: Muscle;
  label: string;
  status: RecoveryStatus;
  /** 0–100; 100 only when ready. */
  percent: number;
  /** Days until it's ready; 0 when it is. */
  daysLeft: number;
  /** When it was last worked hard enough to need recovering from, and how much. Null when it wasn't lately. */
  lastTrained: { date: string; sets: number } | null;
}

/** Further back than this, whatever was done has worn off. */
const WINDOW_DAYS = 7;
/** Less than this many hard sets isn't worth recovering from. */
const MIN_SETS = 1;
const MAX_DAYS = 4;
/** They're back sooner than the big ones. */
const QUICK = new Set<Muscle>(['abs', 'obliques', 'calves', 'forearms']);
/** Recovery is never finished to the hour; this close counts as ready. */
const NEAR_ENOUGH = 0.3;

const daysBetween = (a: string, b: string) => Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);

/** Running and cycling tire the legs too: about a hard set per quarter of an hour. */
function cardioSets(c: CardioEntry): Partial<Record<Muscle, number>> {
  const n = Math.min(6, c.durationMin / 15);
  if (c.activity === 'run') return { calves: n, quads: n, hamstrings: n * 0.75 };
  if (c.activity === 'cycle') return { quads: n, glutes: n * 0.5 };
  return {};
}

/** Hard sets each muscle did in a session: a whole one where it leads the lift, half where it helps. */
function setsByMuscle(w: WorkoutLogEntry): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  const add = (m: Muscle, n: number) => out.set(m, (out.get(m) ?? 0) + n);
  for (const log of w.exerciseLogs ?? []) {
    const ex = findExercise(log.exerciseId);
    const targets = ex && musclesFor(ex);
    const n = countedSets(log.sets).length;
    if (!targets || n === 0) continue;
    for (const m of targets.primary) add(m, n);
    for (const m of targets.secondary) add(m, n / 2);
  }
  for (const c of w.cardio ?? []) for (const [m, n] of Object.entries(cardioSets(c))) add(m as Muscle, n);
  return out;
}

/**
 * How recovered each muscle is on `today`, from the last week's training.
 *
 * An estimate, and meant to read as one. Three hard sets need about a day, eight about two, ten or
 * more three; abs, calves and forearms come back sooner. A rough-feeling session or short nights
 * since stretch it, and training a muscle before it has recovered adds to what was left. Workouts
 * are logged by day, so it counts in days — an hour would be made up.
 */
export function recoveryMap(workouts: WorkoutLogEntry[], sleep: SleepEntry[], today: string): MuscleRecovery[] {
  const from = addDaysISO(today, -WINDOW_DAYS);
  // One entry per day: two sessions in a day tire a muscle together.
  const days = new Map<string, { sets: Map<Muscle, number>; rough: boolean }>();
  for (const w of workouts) {
    if (w.date < from || w.date > today) continue;
    const d = days.get(w.date) ?? { sets: new Map<Muscle, number>(), rough: false };
    for (const [m, n] of setsByMuscle(w)) d.sets.set(m, (d.sets.get(m) ?? 0) + n);
    if (w.feel !== undefined && w.feel <= 2) d.rough = true;
    days.set(w.date, d);
  }
  const dates = [...days.keys()].sort();

  return MUSCLES.map((muscle) => {
    let left = 0;
    let total = 0;
    let last: { date: string; sets: number } | null = null;
    for (const date of dates) {
      const { sets, rough } = days.get(date)!;
      const n = sets.get(muscle) ?? 0;
      if (n < MIN_SETS) continue;
      if (last) left = Math.max(0, left - daysBetween(last.date, date));
      const nights = sleep.filter((s) => s.date > date && s.date <= today && s.hours > 0);
      const shortNights = nights.length > 0 && nights.reduce((t, s) => t + s.hours, 0) / nights.length < 6;
      const need = (0.6 + 0.2 * n) * (QUICK.has(muscle) ? 0.75 : 1) * (rough ? 1.15 : 1) * (shortNights ? 1.15 : 1);
      left = Math.min(MAX_DAYS, left + Math.min(need, 3.2));
      total = left;
      last = { date, sets: Math.round(n * 2) / 2 };
    }
    if (last) left = Math.max(0, left - daysBetween(last.date, today));
    const daysLeft = Math.max(0, Math.ceil(left - NEAR_ENOUGH - 1e-9));
    return {
      muscle,
      label: MUSCLE_LABELS[muscle],
      status: daysLeft === 0 ? 'ready' : daysLeft === 1 ? 'nearly' : 'tired',
      percent: daysLeft === 0 ? 100 : Math.min(95, Math.round((1 - left / total) * 100)),
      daysLeft,
      lastTrained: last,
    };
  });
}

/** "ready now", "ready tomorrow", "ready Thursday". */
export function readyWhen(r: Pick<MuscleRecovery, 'daysLeft'>, today: string): string {
  if (r.daysLeft === 0) return 'ready now';
  if (r.daysLeft === 1) return 'ready tomorrow';
  return `ready ${parseISODate(addDaysISO(today, r.daysLeft)).toLocaleDateString('en-US', { weekday: 'long' })}`;
}

/** The muscles a session leans on that haven't recovered, most-used first. */
export function notReadyFor(exercises: Exercise[], map: MuscleRecovery[]): (MuscleRecovery & { share: number })[] {
  return muscleShare(exercises.map((e) => ({ exercise: e, sets: e.sets ?? 3 })))
    .filter((s) => s.percent >= 12)
    .map((s) => ({ ...map.find((r) => r.muscle === s.muscle)!, share: s.percent }))
    .filter((r) => r.status !== 'ready');
}
