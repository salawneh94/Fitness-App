import type { Exercise, ExerciseCategory } from './types';
import { MOVEMENT_PATTERN, parseRepRange } from './progression';

export type Muscle =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

/** Display order: top of the body to the bottom, front before back — how people scan a muscle list. */
export const MUSCLES: Muscle[] = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'lats', 'upper_back', 'lower_back', 'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves'];

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearms: 'Forearms',
  lats: 'Lats',
  upper_back: 'Upper back',
  lower_back: 'Lower back',
  abs: 'Abs',
  obliques: 'Obliques',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

export interface MuscleTargets {
  /** What the exercise is for. */
  primary: Muscle[];
  /** What helps — worked, but not the point. */
  secondary: Muscle[];
}

const m = (primary: Muscle[], secondary: Muscle[] = []): MuscleTargets => ({ primary, secondary });

/**
 * What each library exercise works, from standard exercise anatomy (prime movers as primary,
 * synergists and major stabilisers as secondary). Cardio machines are left out on purpose: twenty
 * minutes on a bike isn't "sets of quads", and counting it as such would swamp every split.
 * A test keeps this table in step with the library.
 */
export const EXERCISE_MUSCLES: Record<string, MuscleTargets> = {
  // chest
  'bench-press': m(['chest'], ['shoulders', 'triceps']),
  'incline-db-press': m(['chest'], ['shoulders', 'triceps']),
  'push-up': m(['chest'], ['shoulders', 'triceps', 'abs']),
  dips: m(['chest', 'triceps'], ['shoulders']),
  'cable-fly': m(['chest'], ['shoulders']),
  'decline-bench-press': m(['chest'], ['triceps', 'shoulders']),
  'decline-db-press': m(['chest'], ['triceps', 'shoulders']),
  'pec-deck-fly': m(['chest'], ['shoulders']),
  // back
  deadlift: m(['hamstrings', 'glutes', 'lower_back'], ['upper_back', 'quads', 'forearms']),
  'pull-up': m(['lats'], ['biceps', 'upper_back', 'forearms']),
  'barbell-row': m(['upper_back', 'lats'], ['biceps', 'lower_back']),
  'lat-pulldown': m(['lats'], ['biceps', 'upper_back']),
  't-bar-row': m(['upper_back', 'lats'], ['biceps', 'lower_back']),
  'single-arm-db-row': m(['lats', 'upper_back'], ['biceps']),
  'chest-supported-row': m(['upper_back', 'lats'], ['biceps']),
  'rack-pull': m(['upper_back', 'lower_back'], ['glutes', 'hamstrings', 'forearms']),
  // shoulders
  ohp: m(['shoulders'], ['triceps', 'upper_back']),
  'lateral-raise': m(['shoulders']),
  'face-pull': m(['shoulders', 'upper_back']),
  'arnold-press': m(['shoulders'], ['triceps']),
  'front-raise': m(['shoulders']),
  shrugs: m(['upper_back'], ['forearms']),
  // arms
  'barbell-curl': m(['biceps'], ['forearms']),
  'tricep-pushdown': m(['triceps']),
  'hammer-curl': m(['biceps', 'forearms']),
  'skull-crusher': m(['triceps']),
  'preacher-curl': m(['biceps'], ['forearms']),
  'close-grip-bench-press': m(['triceps'], ['chest', 'shoulders']),
  // legs
  squat: m(['quads', 'glutes'], ['hamstrings', 'lower_back', 'abs']),
  'leg-press': m(['quads', 'glutes'], ['hamstrings']),
  lunge: m(['quads', 'glutes'], ['hamstrings', 'calves']),
  'leg-curl': m(['hamstrings'], ['calves']),
  'calf-raise': m(['calves']),
  'front-squat': m(['quads'], ['glutes', 'abs', 'upper_back']),
  'bulgarian-split-squat': m(['quads', 'glutes'], ['hamstrings']),
  'goblet-squat': m(['quads', 'glutes'], ['abs']),
  'step-up': m(['quads', 'glutes'], ['hamstrings', 'calves']),
  'leg-extension': m(['quads']),
  // glutes
  'hip-thrust': m(['glutes'], ['hamstrings']),
  rdl: m(['hamstrings', 'glutes'], ['lower_back']),
  'cable-kickback': m(['glutes'], ['hamstrings']),
  'glute-bridge': m(['glutes'], ['hamstrings']),
  'sumo-deadlift': m(['glutes', 'quads', 'hamstrings'], ['lower_back', 'upper_back']),
  // core
  plank: m(['abs'], ['obliques', 'shoulders']),
  'side-plank': m(['obliques'], ['abs']),
  'hanging-leg-raise': m(['abs'], ['obliques', 'forearms']),
  'russian-twist': m(['obliques'], ['abs']),
  'cable-crunch': m(['abs'], ['obliques']),
  'bicycle-crunch': m(['abs', 'obliques']),
  'dead-bug': m(['abs']),
  'ab-wheel-rollout': m(['abs'], ['lats', 'shoulders']),
  // full body
  burpee: m(['chest', 'quads'], ['shoulders', 'triceps', 'abs']),
  'kettlebell-swing': m(['glutes', 'hamstrings'], ['lower_back', 'shoulders']),
  'mountain-climber': m(['abs'], ['shoulders', 'quads']),
  'jumping-jack': m(['calves'], ['shoulders']),
  thruster: m(['quads', 'shoulders'], ['glutes', 'triceps']),
  // chest (added)
  'deficit-push-up': m(['chest'], ['shoulders', 'triceps', 'abs']),
  'incline-push-up': m(['chest'], ['shoulders', 'triceps']),
  'incline-bench-press': m(['chest'], ['shoulders', 'triceps']),
  'db-bench-press': m(['chest'], ['shoulders', 'triceps']),
  'machine-chest-press': m(['chest'], ['shoulders', 'triceps']),
  'assisted-dips': m(['chest', 'triceps'], ['shoulders']),
  'high-to-low-cable-fly': m(['chest'], ['shoulders']),
  'low-to-high-cable-fly': m(['chest'], ['shoulders']),
  'db-fly': m(['chest'], ['shoulders']),
  // back (added)
  'seated-cable-row': m(['upper_back', 'lats'], ['biceps']),
  'single-arm-cable-row': m(['lats', 'upper_back'], ['biceps']),
  'machine-row': m(['upper_back', 'lats'], ['biceps']),
  'chin-up': m(['lats', 'biceps'], ['upper_back']),
  'assisted-pull-up': m(['lats'], ['biceps', 'upper_back']),
  'close-grip-lat-pulldown': m(['lats'], ['biceps', 'upper_back']),
  'single-arm-lat-pulldown': m(['lats'], ['biceps']),
  'straight-arm-pulldown': m(['lats'], ['triceps', 'abs']),
  // lower back (added)
  'back-extension-machine': m(['lower_back'], ['glutes', 'hamstrings']),
  'back-extension-45': m(['lower_back', 'glutes'], ['hamstrings']),
  'good-morning': m(['hamstrings', 'lower_back'], ['glutes']),
  superman: m(['lower_back'], ['glutes']),
  // shoulders (added)
  'db-shoulder-press': m(['shoulders'], ['triceps']),
  'machine-shoulder-press': m(['shoulders'], ['triceps']),
  'cable-lateral-raise': m(['shoulders']),
  'machine-lateral-raise': m(['shoulders']),
  'rear-delt-cable-fly': m(['shoulders'], ['upper_back']),
  'reverse-pec-deck': m(['shoulders'], ['upper_back']),
  'rear-delt-db-fly': m(['shoulders'], ['upper_back']),
  'db-shrug': m(['upper_back'], ['forearms']),
  // biceps (added)
  'db-curl': m(['biceps'], ['forearms']),
  'ez-bar-curl': m(['biceps'], ['forearms']),
  'incline-db-curl': m(['biceps']),
  'cable-curl': m(['biceps'], ['forearms']),
  'bayesian-cable-curl': m(['biceps']),
  'machine-curl': m(['biceps']),
  'concentration-curl': m(['biceps']),
  // forearms (added)
  'wrist-curl': m(['forearms']),
  'reverse-wrist-curl': m(['forearms']),
  'reverse-curl': m(['forearms', 'biceps']),
  'farmers-carry': m(['forearms', 'upper_back'], ['abs', 'glutes']),
  'dead-hang': m(['forearms'], ['lats']),
  // triceps (added)
  'rope-pushdown': m(['triceps']),
  'single-arm-pushdown': m(['triceps']),
  'overhead-cable-extension': m(['triceps']),
  'db-overhead-extension': m(['triceps']),
  'single-arm-overhead-extension': m(['triceps']),
  'tricep-kickback': m(['triceps']),
  'bench-dip': m(['triceps'], ['chest', 'shoulders']),
  'machine-dip': m(['triceps'], ['chest', 'shoulders']),
  // legs (added)
  'hack-squat': m(['quads', 'glutes'], ['hamstrings']),
  'smith-squat': m(['quads', 'glutes'], ['hamstrings']),
  'reverse-lunge': m(['quads', 'glutes'], ['hamstrings']),
  'seated-leg-curl': m(['hamstrings']),
  'nordic-curl': m(['hamstrings'], ['glutes']),
  'db-rdl': m(['hamstrings', 'glutes'], ['lower_back']),
  'single-leg-rdl': m(['hamstrings', 'glutes'], ['lower_back']),
  'seated-calf-raise': m(['calves']),
  'single-leg-calf-raise': m(['calves']),
  // glutes (added)
  'hip-abduction': m(['glutes']),
  'cable-pull-through': m(['glutes', 'hamstrings'], ['lower_back']),
  'smith-hip-thrust': m(['glutes'], ['hamstrings']),
  // core (added)
  'hanging-knee-raise': m(['abs'], ['obliques', 'forearms']),
  'reverse-crunch': m(['abs']),
  'decline-sit-up': m(['abs'], ['obliques']),
  'cable-woodchopper': m(['obliques'], ['abs']),
  'pallof-press': m(['obliques'], ['abs']),
  // calisthenics: push
  'wall-push-up': m(['chest'], ['shoulders', 'triceps']),
  'knee-push-up': m(['chest'], ['shoulders', 'triceps']),
  'diamond-push-up': m(['triceps', 'chest'], ['shoulders']),
  'archer-push-up': m(['chest'], ['triceps', 'shoulders', 'abs']),
  'pseudo-planche-push-up': m(['chest', 'shoulders'], ['triceps', 'abs']),
  'one-arm-push-up': m(['chest'], ['triceps', 'shoulders', 'obliques']),
  // calisthenics: dips
  'negative-dip': m(['triceps', 'chest'], ['shoulders']),
  'straight-bar-dip': m(['triceps', 'chest'], ['shoulders']),
  'ring-dip': m(['chest', 'triceps'], ['shoulders', 'abs']),
  // calisthenics: pull
  'scapular-pull-up': m(['upper_back'], ['lats']),
  'australian-row': m(['upper_back', 'lats'], ['biceps']),
  'negative-pull-up': m(['lats'], ['biceps', 'upper_back']),
  'chest-to-bar-pull-up': m(['lats', 'upper_back'], ['biceps']),
  'archer-pull-up': m(['lats'], ['biceps', 'upper_back']),
  'negative-muscle-up': m(['lats', 'triceps'], ['chest', 'biceps']),
  'muscle-up': m(['lats', 'triceps'], ['chest', 'biceps', 'abs']),
  'tuck-front-lever': m(['lats'], ['abs', 'upper_back']),
  'adv-tuck-front-lever': m(['lats'], ['abs', 'upper_back']),
  'front-lever': m(['lats'], ['abs', 'upper_back', 'lower_back']),
  // calisthenics: handstand and planche
  'pike-push-up': m(['shoulders'], ['triceps', 'upper_back']),
  'elevated-pike-push-up': m(['shoulders'], ['triceps', 'upper_back']),
  'wall-handstand-hold': m(['shoulders'], ['triceps', 'abs', 'upper_back']),
  'wall-handstand-push-up': m(['shoulders'], ['triceps', 'upper_back']),
  'freestanding-handstand': m(['shoulders'], ['abs', 'triceps', 'forearms']),
  'planche-lean': m(['shoulders'], ['chest', 'abs', 'forearms']),
  'tuck-planche': m(['shoulders'], ['chest', 'abs', 'triceps']),
  // calisthenics: legs
  'air-squat': m(['quads', 'glutes'], ['hamstrings']),
  'split-squat': m(['quads', 'glutes'], ['hamstrings']),
  'assisted-pistol-squat': m(['quads', 'glutes'], ['hamstrings', 'abs']),
  'pistol-squat': m(['quads', 'glutes'], ['hamstrings', 'abs']),
  'shrimp-squat': m(['quads', 'glutes'], ['hamstrings']),
  'jump-squat': m(['quads', 'glutes'], ['calves', 'hamstrings']),
  'single-leg-glute-bridge': m(['glutes'], ['hamstrings']),
  // calisthenics: core
  'hollow-body-hold': m(['abs'], ['obliques']),
  'tuck-l-sit': m(['abs'], ['triceps', 'shoulders']),
  'l-sit': m(['abs'], ['triceps', 'shoulders', 'quads']),
  'toes-to-bar': m(['abs'], ['lats', 'obliques', 'forearms']),
  'dragon-flag': m(['abs'], ['obliques', 'lats']),
  // cardio (added)
};

/** For an exercise the table doesn't know (an older plan, a custom entry): its category's main muscles. */
const BY_CATEGORY: Record<ExerciseCategory, MuscleTargets | null> = {
  chest: m(['chest']),
  back: m(['lats', 'upper_back']),
  shoulders: m(['shoulders']),
  arms: m(['biceps', 'triceps']),
  legs: m(['quads', 'hamstrings']),
  glutes: m(['glutes']),
  core: m(['abs']),
  full_body: m(['quads', 'chest']),
  cardio: null,
};

/** The muscles an exercise works, or null for cardio, which isn't counted as muscle work. */
export function musclesFor(exercise: Pick<Exercise, 'id' | 'category'>): MuscleTargets | null {
  if (exercise.category === 'cardio') return null;
  return EXERCISE_MUSCLES[exercise.id] ?? BY_CATEGORY[exercise.category] ?? null;
}

export interface MuscleShare {
  muscle: Muscle;
  /** Whole percent of the session's muscle work; the list sums to exactly 100. */
  percent: number;
  /** Fractional sets credited to this muscle. */
  sets: number;
}

/**
 * How a session's work splits across muscles, as percentages.
 *
 * Every set counts as one unit of work, shared out among the muscles it trains: a primary muscle
 * gets twice the weight of a secondary one. So a set of bench press is half chest and a quarter
 * each shoulders and triceps; four sets of it and four of curls make a session that is 25% chest,
 * 12.5% shoulders, and so on. Sharing each set out (rather than giving every muscle it touches a
 * whole set) keeps a deadlift, which touches six muscles, from looking like six sets of work.
 *
 * Percentages are rounded so they add up to exactly 100 — a list that sums to 99 looks broken.
 * Cardio and exercises with no sets are left out.
 */
export function muscleShare(items: { exercise: Pick<Exercise, 'id' | 'category'>; sets: number }[]): MuscleShare[] {
  const credit = new Map<Muscle, number>();
  for (const { exercise, sets } of items) {
    const targets = musclesFor(exercise);
    if (!targets || !(sets > 0)) continue;
    const weight = targets.primary.length * 2 + targets.secondary.length;
    if (weight === 0) continue;
    for (const muscle of targets.primary) credit.set(muscle, (credit.get(muscle) ?? 0) + (sets * 2) / weight);
    for (const muscle of targets.secondary) credit.set(muscle, (credit.get(muscle) ?? 0) + sets / weight);
  }
  const total = [...credit.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return [];

  // Largest-remainder rounding: floor everything, then hand the missing points to the biggest remainders.
  const rows = [...credit.entries()].map(([muscle, sets]) => {
    const exact = (sets / total) * 100;
    return { muscle, sets, exact, percent: Math.floor(exact) };
  });
  let missing = 100 - rows.reduce((s, r) => s + r.percent, 0);
  for (const r of [...rows].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)))) {
    if (missing <= 0) break;
    r.percent += 1;
    missing -= 1;
  }
  return rows
    .filter((r) => r.percent > 0)
    .sort((a, b) => b.percent - a.percent || MUSCLES.indexOf(a.muscle) - MUSCLES.indexOf(b.muscle))
    .map(({ muscle, percent, sets }) => ({ muscle, percent, sets: Math.round(sets * 100) / 100 }));
}

/**
 * Library exercises that train `muscle` as a primary target, best substitutes first.
 *
 * With `like` given (the exercise being swapped out), the same movement comes first — a squat for a
 * squat — then different equipment before the same, since the usual reason to swap is that the bar
 * or the machine is taken; then by name. A rep-counted lift is never offered a timed hold, or the
 * other way round, because progression is built from reps.
 */
export function exercisesForMuscle(
  muscle: Muscle | null,
  library: Exercise[],
  like?: Exercise,
  exclude: string[] = [],
  /** 'secondary': exercises that work the muscle as a helper instead — the fallback group in a picker. */
  role: 'primary' | 'secondary' = 'primary'
): Exercise[] {
  const timed = like ? parseRepRange(like.reps) === null && like.category !== 'cardio' : null;
  const pattern = like ? MOVEMENT_PATTERN[like.id] : undefined;
  const equipment = like?.equipment.toLowerCase();
  return library
    .filter((e) => !exclude.includes(e.id) && e.id !== like?.id)
    .filter((e) => (muscle === null ? role === 'primary' && e.category !== 'cardio' : musclesFor(e)?.[role].includes(muscle)))
    .filter((e) => timed === null || (parseRepRange(e.reps) === null) === timed)
    .sort((a, b) => {
      const samePattern = (e: Exercise) => (pattern && MOVEMENT_PATTERN[e.id] === pattern ? 0 : 1);
      const sameKit = (e: Exercise) => (equipment && e.equipment.toLowerCase() === equipment ? 1 : 0);
      return samePattern(a) - samePattern(b) || sameKit(a) - sameKit(b) || a.name.localeCompare(b.name);
    });
}

/** Rest options offered in the app, in seconds. */
export const REST_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240];

/**
 * A sensible rest between sets when the plan doesn't say: longer for heavy, low-rep work, which
 * needs it to recover strength, shorter for high reps and holds.
 */
export function defaultRestSec(exercise: Pick<Exercise, 'reps' | 'category'>): number {
  if (exercise.category === 'cardio') return 60;
  const range = parseRepRange(exercise.reps);
  if (!range) return 45; // timed holds
  if (range.min <= 5) return 180;
  if (range.min <= 8) return 120;
  if (range.min <= 12) return 90;
  return 60;
}

/** "1:30", "45 s", "2 min" — rest as people say it. */
export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
