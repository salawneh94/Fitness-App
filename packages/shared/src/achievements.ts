import type { FoodEntry, SleepEntry, StepsEntry, WeightEntry, WorkoutLogEntry } from './types';
import { sessionVolume } from './sessionRecap';
import { workingSets } from './sets';
import { addDaysISO, parseISODate } from './calc';

export type AchievementGroup = 'training' | 'consistency' | 'strength' | 'bodyweight' | 'cardio' | 'habits';

export const ACHIEVEMENT_GROUPS: { id: AchievementGroup; label: string }[] = [
  { id: 'training', label: 'Training' },
  { id: 'consistency', label: 'Consistency' },
  { id: 'strength', label: 'Strength' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'habits', label: 'Habits' },
];

export interface AchievementInput {
  workouts: WorkoutLogEntry[];
  food: FoodEntry[];
  sleep: SleepEntry[];
  steps: StepsEntry[];
  weights: WeightEntry[];
  /** Used only for days before the first weigh-in. */
  profileWeightKg: number;
}

/** Running totals, as they stood at the end of a day. */
interface Tally {
  workouts: number;
  weekStreak: number;
  heavier: number;
  tonnes: number;
  bench: number;
  squat: number;
  deadlift: number;
  pullUps: number;
  pushUps: number;
  pistols: number;
  muscleUps: number;
  lSit: number;
  handstand: number;
  longestRun: number;
  cardioKm: number;
  proteinDays: number;
  sleepNights: number;
  stepDays: number;
}

interface Definition {
  id: string;
  group: AchievementGroup;
  emoji: string;
  title: string;
  /** What it takes, as an instruction. */
  how: string;
  target: number;
  value: (t: Tally) => number;
  /** What's being counted, for "32 of 50 workouts". */
  unit: string;
}

const def = (id: string, group: AchievementGroup, emoji: string, title: string, how: string, target: number, value: (t: Tally) => number, unit: string): Definition => ({ id, group, emoji, title, how, target, value, unit });

/**
 * Worth having, and safe to chase: nothing for losing weight, for eating less, or for training
 * every day without rest.
 */
const DEFINITIONS: Definition[] = [
  def('workouts-1', 'training', '🎬', 'Day one', 'Log your first workout.', 1, (t) => t.workouts, 'workouts'),
  def('workouts-10', 'training', '🔟', 'Double digits', 'Log 10 workouts.', 10, (t) => t.workouts, 'workouts'),
  def('workouts-50', 'training', '🏋️', 'Part of the furniture', 'Log 50 workouts.', 50, (t) => t.workouts, 'workouts'),
  def('workouts-100', 'training', '💯', 'The hundred', 'Log 100 workouts.', 100, (t) => t.workouts, 'workouts'),
  def('workouts-250', 'training', '👑', 'Gym royalty', 'Log 250 workouts.', 250, (t) => t.workouts, 'workouts'),

  def('weeks-4', 'consistency', '🌱', 'A month solid', 'Train at least twice a week, 4 weeks in a row.', 4, (t) => t.weekStreak, 'weeks'),
  def('weeks-12', 'consistency', '🌳', 'It’s a habit now', 'Train at least twice a week, 12 weeks in a row.', 12, (t) => t.weekStreak, 'weeks'),
  def('weeks-26', 'consistency', '🗓️', 'Half a year', 'Train at least twice a week, 26 weeks in a row.', 26, (t) => t.weekStreak, 'weeks'),
  def('weeks-52', 'consistency', '🏆', 'A whole year', 'Train at least twice a week, 52 weeks in a row.', 52, (t) => t.weekStreak, 'weeks'),

  def('heavier-1', 'strength', '📈', 'Heavier than ever', 'Beat your heaviest weight on any lift.', 1, (t) => t.heavier, 'times'),
  def('heavier-25', 'strength', '🚀', 'Always climbing', 'Beat your heaviest weight on a lift 25 times.', 25, (t) => t.heavier, 'times'),
  def('tonnes-10', 'strength', '🐘', 'Ten tonnes', 'Lift 10 tonnes in total.', 10, (t) => t.tonnes, 'tonnes'),
  def('tonnes-150', 'strength', '🐋', 'Blue whale', 'Lift 150 tonnes in total: the weight of a blue whale.', 150, (t) => t.tonnes, 'tonnes'),
  def('tonnes-500', 'strength', '✈️', 'Jumbo jet', 'Lift 500 tonnes in total, more than a fully loaded jumbo jet.', 500, (t) => t.tonnes, 'tonnes'),
  def('bench-half', 'strength', '🪙', 'Half your weight', 'Bench press half your bodyweight.', 0.5, (t) => t.bench, '× bodyweight'),
  def('bench-1', 'strength', '🥇', 'Bodyweight bench', 'Bench press your own bodyweight.', 1, (t) => t.bench, '× bodyweight'),
  def('squat-1', 'strength', '🦵', 'Bodyweight squat', 'Squat your own bodyweight with a barbell.', 1, (t) => t.squat, '× bodyweight'),
  def('squat-1.5', 'strength', '🦿', 'Squat and a half', 'Squat one and a half times your bodyweight.', 1.5, (t) => t.squat, '× bodyweight'),
  def('deadlift-1.25', 'strength', '⚓', 'Off the floor', 'Deadlift one and a quarter times your bodyweight.', 1.25, (t) => t.deadlift, '× bodyweight'),
  def('deadlift-2', 'strength', '🏗️', 'Double deadlift', 'Deadlift twice your bodyweight.', 2, (t) => t.deadlift, '× bodyweight'),

  def('push-ups-20', 'bodyweight', '💪', 'Twenty push-ups', 'Do 20 full push-ups in one set.', 20, (t) => t.pushUps, 'push-ups'),
  def('pull-up-1', 'bodyweight', '🧗', 'First pull-up', 'Do a full pull-up or chin-up, no help.', 1, (t) => t.pullUps, 'pull-ups'),
  def('pull-ups-10', 'bodyweight', '🦍', 'Ten pull-ups', 'Do 10 pull-ups or chin-ups in one set.', 10, (t) => t.pullUps, 'pull-ups'),
  def('pistol-1', 'bodyweight', '🦩', 'One-legged', 'Do a pistol squat.', 1, (t) => t.pistols, 'pistol squats'),
  def('l-sit-15', 'bodyweight', '🪑', 'L-sit', 'Hold an L-sit for 15 seconds.', 15, (t) => t.lSit, 'seconds'),
  def('handstand-10', 'bodyweight', '🤸', 'Upside down', 'Hold a freestanding handstand for 10 seconds.', 10, (t) => t.handstand, 'seconds'),
  def('muscle-up-1', 'bodyweight', '🦅', 'Over the bar', 'Do a muscle-up.', 1, (t) => t.muscleUps, 'muscle-ups'),

  def('run-5', 'cardio', '👟', 'First 5K', 'Run 5 km in one go.', 5, (t) => t.longestRun, 'km'),
  def('run-10', 'cardio', '🏃', 'Ten K', 'Run 10 km in one go.', 10, (t) => t.longestRun, 'km'),
  def('cardio-100', 'cardio', '🗺️', 'A hundred kilometres', 'Run, ride, row and swim 100 km in total.', 100, (t) => t.cardioKm, 'km'),

  def('protein-7', 'habits', '🍳', 'Fuelled', 'Eat 1.6 g of protein per kg of bodyweight on 7 days.', 7, (t) => t.proteinDays, 'days'),
  def('protein-30', 'habits', '🥩', 'Built on protein', 'Eat 1.6 g of protein per kg of bodyweight on 30 days.', 30, (t) => t.proteinDays, 'days'),
  def('sleep-30', 'habits', '😴', 'Well rested', 'Sleep 7 hours or more on 30 nights.', 30, (t) => t.sleepNights, 'nights'),
  def('steps-20', 'habits', '🚶', 'On your feet', 'Walk 10,000 steps on 20 days.', 20, (t) => t.stepDays, 'days'),
];

export interface Achievement {
  id: string;
  group: AchievementGroup;
  emoji: string;
  title: string;
  how: string;
  /** The day it was earned; null while it isn't. */
  earnedOn: string | null;
  /** 0–1; 1 only when earned. */
  progress: number;
  /** "32 of 50 workouts", "0.8 of 1 × bodyweight". */
  progressText: string;
}

/** A session of training. Walks (many come in from Health by themselves) count as steps, not workouts. */
function isTraining(w: WorkoutLogEntry): boolean {
  if (w.exerciseLogs?.some((e) => workingSets(e.sets).length > 0)) return true;
  return !(w.cardio?.length && w.cardio.every((c) => c.activity === 'walk'));
}

const mondayOf = (iso: string) => addDaysISO(iso, -((parseISODate(iso).getDay() + 6) % 7));

/**
 * Every achievement, with when it was earned or how close it is.
 *
 * Worked out from the logs every time rather than stored: what was done before this existed
 * counts, every device agrees, and correcting a mistyped set takes back what it wrongly earned.
 * Bodyweight is taken as it was on the day, so a later weigh-in never changes an old one.
 */
export function achievements(input: AchievementInput): Achievement[] {
  const t: Tally = { workouts: 0, weekStreak: 0, heavier: 0, tonnes: 0, bench: 0, squat: 0, deadlift: 0, pullUps: 0, pushUps: 0, pistols: 0, muscleUps: 0, lSit: 0, handstand: 0, longestRun: 0, cardioKm: 0, proteinDays: 0, sleepNights: 0, stepDays: 0 };

  const byDay = new Map<string, { workouts: WorkoutLogEntry[]; protein: number; sleep: number; steps: number }>();
  const day = (d: string) => {
    let x = byDay.get(d);
    if (!x) byDay.set(d, (x = { workouts: [], protein: 0, sleep: 0, steps: 0 }));
    return x;
  };
  for (const w of input.workouts) day(w.date).workouts.push(w);
  for (const f of input.food) day(f.date).protein += f.proteinG * f.quantity;
  for (const s of input.sleep) day(s.date).sleep = s.hours;
  for (const s of input.steps) day(s.date).steps = s.steps;

  const weights = [...input.weights].sort((a, b) => a.date.localeCompare(b.date));
  let wi = 0;
  let bodyweight = weights[0]?.weightKg ?? input.profileWeightKg;
  const heaviest = new Map<string, number>();
  let week = { monday: '', sessions: 0 };
  let lastGoodWeek = '';
  let streak = 0;
  const earned = new Map<string, string>();

  for (const date of [...byDay.keys()].sort()) {
    while (wi < weights.length && weights[wi].date <= date) bodyweight = weights[wi++].weightKg;
    const d = byDay.get(date)!;

    for (const w of d.workouts) {
      if (isTraining(w)) {
        t.workouts++;
        const monday = mondayOf(date);
        week = week.monday === monday ? { monday, sessions: week.sessions + 1 } : { monday, sessions: 1 };
        if (week.sessions === 2) {
          streak = lastGoodWeek && addDaysISO(lastGoodWeek, 7) === monday ? streak + 1 : 1;
          lastGoodWeek = monday;
          t.weekStreak = Math.max(t.weekStreak, streak);
        }
      }
      t.tonnes += sessionVolume(w.exerciseLogs, bodyweight) / 1000;
      for (const e of w.exerciseLogs ?? []) {
        const sets = workingSets(e.sets).filter((s) => s.reps > 0);
        if (!sets.length) continue;
        const top = Math.max(...sets.map((s) => s.weightKg));
        const most = Math.max(...sets.map((s) => s.reps));
        const before = heaviest.get(e.exerciseId);
        if (before !== undefined && before > 0 && top > before) t.heavier++;
        heaviest.set(e.exerciseId, Math.max(before ?? 0, top));
        const ratio = bodyweight > 0 ? top / bodyweight : 0;
        switch (e.exerciseId) {
          case 'bench-press': t.bench = Math.max(t.bench, ratio); break;
          case 'squat': t.squat = Math.max(t.squat, ratio); break;
          case 'deadlift':
          case 'sumo-deadlift': t.deadlift = Math.max(t.deadlift, ratio); break;
          case 'pull-up':
          case 'chin-up': t.pullUps = Math.max(t.pullUps, most); break;
          case 'push-up': t.pushUps = Math.max(t.pushUps, most); break;
          case 'pistol-squat': t.pistols = Math.max(t.pistols, most); break;
          case 'muscle-up': t.muscleUps = Math.max(t.muscleUps, most); break;
          case 'l-sit': t.lSit = Math.max(t.lSit, most); break;
          case 'freestanding-handstand': t.handstand = Math.max(t.handstand, most); break;
        }
      }
      for (const c of w.cardio ?? []) {
        if (c.activity === 'walk') continue;
        t.cardioKm += c.distanceKm ?? 0;
        if (c.activity === 'run') t.longestRun = Math.max(t.longestRun, c.distanceKm ?? 0);
      }
    }
    if (bodyweight > 0 && d.protein >= bodyweight * 1.6) t.proteinDays++;
    if (d.sleep >= 7) t.sleepNights++;
    if (d.steps >= 10_000) t.stepDays++;

    for (const a of DEFINITIONS) if (!earned.has(a.id) && a.value(t) >= a.target) earned.set(a.id, date);
  }

  return DEFINITIONS.map((a) => {
    const earnedOn = earned.get(a.id) ?? null;
    const value = Math.min(a.target, a.value(t));
    // Rounded down, so it never reads "50 of 50" a moment before it's earned.
    const shown = earnedOn ? a.target : a.target < 3 && a.unit.startsWith('×') ? Math.floor(value * 100) / 100 : a.unit === 'km' || a.unit === 'tonnes' ? Math.floor(value * 10) / 10 : Math.floor(value);
    return { id: a.id, group: a.group, emoji: a.emoji, title: a.title, how: a.how, earnedOn, progress: earnedOn ? 1 : Math.min(0.99, value / a.target), progressText: `${shown} of ${a.target} ${a.unit}` };
  });
}

/** What's closest to being earned, at most one from each group so it isn't three of a kind. */
export function nextUp(all: Achievement[], count = 3): Achievement[] {
  const seen = new Set<AchievementGroup>();
  return [...all]
    .filter((a) => !a.earnedOn && a.progress > 0)
    .sort((a, b) => b.progress - a.progress)
    .filter((a) => !seen.has(a.group) && seen.add(a.group))
    .slice(0, count);
}
