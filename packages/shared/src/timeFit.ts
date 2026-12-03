import type { Exercise } from './types';
import { defaultRestSec } from './muscles';
import { MOVEMENT_PATTERN, incrementForEquipment } from './progression';

/** Time under the bar for one set, including getting set up for it. */
const SET_SEC = 45;
/** Walking to the next station, loading it, a sip of water. */
const CHANGEOVER_SEC = 60;
/** A cardio block in a plan with no stated length. */
const CARDIO_MIN = 15;

/** The movements a session is built around: squats, hinges, presses, pulls, lunges. */
const MAIN_PATTERNS = new Set(['horizontal_push', 'vertical_push', 'horizontal_pull', 'vertical_pull', 'squat', 'lunge', 'hinge', 'hip_extension', 'squat_press']);

export function isMainLift(exercise: Pick<Exercise, 'id'>): boolean {
  return MAIN_PATTERNS.has(MOVEMENT_PATTERN[exercise.id] ?? '');
}

function restOf(e: Exercise): number {
  return e.restSec ?? defaultRestSec(e);
}

function exerciseSec(e: Exercise): number {
  if (e.category === 'cardio') {
    const stated = e.notes?.match(/(\d+)\s*min/);
    return (stated ? Number(stated[1]) : CARDIO_MIN) * 60;
  }
  const sets = e.sets ?? 3;
  // No rest after the last set: that's the changeover.
  return sets * SET_SEC + Math.max(0, sets - 1) * restOf(e) + CHANGEOVER_SEC;
}

/** Roughly how long a session takes, in whole minutes, from its sets and rests. */
export function estimateMinutes(exercises: Exercise[]): number {
  return Math.round(exercises.reduce((s, e) => s + exerciseSec(e), 0) / 60);
}

export interface TimeFit {
  exercises: Exercise[];
  minutes: number;
  /** What was changed, in order, as people would say it. Empty when it already fits. */
  changes: string[];
  /** False when even the trimmed session runs over: then it's as short as it sensibly gets. */
  fits: boolean;
}

/**
 * The same workout, cut to fit the time someone has.
 *
 * In the order a coach would cut: first shorter rests (down to 90 s on main lifts and 60 s on the
 * rest); then accessories down to two sets; then accessories dropped, last first; and only then
 * main lifts down to three sets, and to two. The main lifts are the point of the session, so they
 * go last, and the first exercise is never dropped.
 */
export function fitToTime(exercises: Exercise[], minutes: number): TimeFit {
  let plan = exercises.map((e) => ({ ...e }));
  const budget = minutes * 60;
  const total = () => plan.reduce((s, e) => s + exerciseSec(e), 0);
  const done = (): TimeFit => ({ exercises: plan, minutes: Math.round(total() / 60), changes: describe(exercises, plan), fits: total() <= budget });
  if (total() <= budget) return done();

  // 1. Shorter rests.
  plan = plan.map((e) => {
    if (e.category === 'cardio') return e;
    const floor = isMainLift(e) ? 90 : 60;
    const rest = restOf(e);
    return rest <= floor ? e : { ...e, restSec: Math.max(floor, Math.round((rest * 0.75) / 15) * 15) };
  });
  if (total() <= budget) return done();

  // 2. Accessories down to two sets.
  for (const e of plan) {
    if (!isMainLift(e) && e.category !== 'cardio' && (e.sets ?? 3) > 2) {
      e.sets = 2;
      if (total() <= budget) return done();
    }
  }

  // 3. Accessories dropped, from the end.
  for (let i = plan.length - 1; i > 0; i--) {
    if (!isMainLift(plan[i])) {
      plan.splice(i, 1);
      if (total() <= budget) return done();
    }
  }

  // 4. Main lifts trimmed, to three sets and then to two, from the end.
  for (const floor of [3, 2]) {
    for (let i = plan.length - 1; i >= 0; i--) {
      const e = plan[i];
      if (e.category !== 'cardio' && (e.sets ?? 3) > floor) {
        e.sets = floor;
        if (total() <= budget) return done();
      }
    }
  }

  // 5. Main lifts dropped from the end, keeping the first.
  while (plan.length > 1 && total() > budget) plan.pop();
  return done();
}

/** What changed between the plan and the trimmed session, as people would say it: rests, sets, skips. */
function describe(before: Exercise[], after: Exercise[]): string[] {
  const kept = new Map(after.map((e) => [e.id, e]));
  const rests = after.filter((e) => e.category !== 'cardio' && restOf(e) < restOf(before.find((b) => b.id === e.id)!)).map((e) => e.name);
  const sets = before.flatMap((b) => {
    const a = kept.get(b.id);
    return a && (a.sets ?? 3) !== (b.sets ?? 3) ? [`${b.name}: ${b.sets ?? 3} → ${a.sets ?? 3} sets`] : [];
  });
  const skips = before.filter((b) => !kept.has(b.id)).map((b) => `Skip ${b.name}`);
  return [...(rests.length ? [`Shorter rests on ${list(rests)}`] : []), ...sets, ...skips];
}

function list(names: string[]): string {
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export interface WarmupSet {
  weightKg: number;
  reps: number;
}

/** An empty Olympic bar. */
const BAR_KG = 20;

/**
 * Lighter sets to work up to the day's weight: more reps light, fewer as it gets heavy, so the
 * muscles and the groove are ready without tiring anything before the sets that count.
 *
 * For barbell lifts: the empty bar for 10, then about 50% × 5, 70% × 3, and 85% × 1 when the
 * working weight is heavy (100 kg or more). Dumbbells, machines and cables get 50% × 8 and
 * 75% × 4. Each is rounded down to a weight that can be loaded, and steps that would repeat a
 * weight or reach the working weight are left out. Empty for light work (under 2 bars' worth on a
 * barbell, or 10 kg otherwise), bodyweight exercises and anything not a main lift: an isolation
 * exercise after the main lifts is already warm.
 */
export function warmupSets(exercise: Pick<Exercise, 'id' | 'equipment'>, workingKg: number): WarmupSet[] {
  if (!isMainLift(exercise) || workingKg <= 0) return [];
  const step = incrementForEquipment(exercise.equipment);
  if (step === 0) return [];
  const barbell = step === 2.5 && /barbell|ez-bar|t-bar/i.test(exercise.equipment);
  if (barbell ? workingKg < 2 * BAR_KG : workingKg < 10) return [];

  const plan: [number, number][] = barbell
    ? [[0, 10], [0.5, 5], [0.7, 3], ...(workingKg >= 100 ? ([[0.85, 1]] as [number, number][]) : [])]
    : [[0.5, 8], [0.75, 4]];
  const sets: WarmupSet[] = [];
  for (const [share, reps] of plan) {
    const kg = share === 0 ? BAR_KG : Math.max(barbell ? BAR_KG : step, Math.floor((workingKg * share) / step) * step);
    const last = sets[sets.length - 1]?.weightKg ?? 0;
    if (kg <= last || kg >= workingKg) continue;
    sets.push({ weightKg: kg, reps });
  }
  return sets;
}

/**
 * A missed session's main lifts, added to another day's session — so a missed leg day doesn't
 * mean a week without squats.
 *
 * Takes up to `max` main lifts from the missed session that the other session doesn't already
 * have (by exercise or by movement: no second squat on a day that squats), at no more than three
 * sets each, and puts them after that session's own main lifts, before its accessories.
 */
export function foldMainLifts(into: Exercise[], from: Exercise[], max = 2): { exercises: Exercise[]; added: Exercise[] } {
  const patterns = new Set(into.map((e) => MOVEMENT_PATTERN[e.id]).filter(Boolean));
  const added = from
    .filter((e) => isMainLift(e) && !into.some((x) => x.id === e.id) && !patterns.has(MOVEMENT_PATTERN[e.id]))
    .slice(0, max)
    .map((e) => ({ ...e, sets: Math.min(e.sets ?? 3, 3) }));
  let at = 0;
  into.forEach((e, i) => {
    if (isMainLift(e)) at = i + 1;
  });
  return { exercises: [...into.slice(0, at), ...added, ...into.slice(at)], added };
}
