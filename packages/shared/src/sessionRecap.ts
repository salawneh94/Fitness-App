import { countedSets } from './sets';
import type { ExerciseLogEntry, FoodEntry, SleepEntry, WorkoutLogEntry } from './types';
import { findExercise } from './data/exercises';
import { equipmentKind } from './exerciseBrowse';
import { isTimedHold } from './calisthenics';
import { musclesFor, type Muscle } from './muscles';
import { addDaysISO } from './calc';
import { recoveryMap } from './recovery';

// --- Volume -------------------------------------------------------------------------------------------

/**
 * Share of bodyweight a bodyweight exercise moves per rep — the usual estimates: a push-up is about
 * two thirds of you, a pull-up or a dip all of you, an inverted row about half.
 */
const BODYWEIGHT_SHARE: Record<string, number> = {
  'push-up': 0.64, 'wall-push-up': 0.3, 'incline-push-up': 0.45, 'knee-push-up': 0.5, 'deficit-push-up': 0.7, 'diamond-push-up': 0.66,
  'archer-push-up': 0.75, 'pseudo-planche-push-up': 0.75, 'one-arm-push-up': 0.8,
  'pull-up': 1, 'chin-up': 1, 'negative-pull-up': 1, 'chest-to-bar-pull-up': 1, 'archer-pull-up': 1, 'muscle-up': 1, 'negative-muscle-up': 1,
  'scapular-pull-up': 0.3, 'australian-row': 0.5, dips: 0.95, 'negative-dip': 0.95, 'straight-bar-dip': 0.95, 'ring-dip': 0.95, 'bench-dip': 0.6,
  'air-squat': 0.7, 'split-squat': 0.8, 'assisted-pistol-squat': 0.8, 'pistol-squat': 0.9, 'shrimp-squat': 0.9, 'jump-squat': 0.7,
  'pike-push-up': 0.6, 'elevated-pike-push-up': 0.7, 'wall-handstand-push-up': 0.9,
};
const DEFAULT_BODYWEIGHT_SHARE = 0.5;

/**
 * Total weight moved: weight × reps over every set. For bodyweight moves the body counts, at its
 * share for the movement, plus anything added (a vest, a belt). Holds and cardio move nothing.
 */
export function sessionVolume(logs: ExerciseLogEntry[] | undefined, bodyweightKg: number): number {
  let total = 0;
  for (const log of logs ?? []) {
    const ex = findExercise(log.exerciseId);
    if (ex && (ex.category === 'cardio' || isTimedHold(ex))) continue;
    const bodyweight = ex ? equipmentKind(ex.equipment) === 'bodyweight' : false;
    for (const s of countedSets(log.sets)) {
      const load = s.weightKg + (bodyweight ? bodyweightKg * (BODYWEIGHT_SHARE[log.exerciseId] ?? DEFAULT_BODYWEIGHT_SHARE) : 0);
      total += load * s.reps;
    }
  }
  return Math.round(total);
}

// --- Fun equivalents ----------------------------------------------------------------------------------

export const HEAVY_THINGS: { kg: number; one: string; many: string; emoji: string }[] = [
  { kg: 30, one: 'golden retriever', many: 'golden retrievers', emoji: '🐕' },
  { kg: 100, one: 'fridge', many: 'fridges', emoji: '🧊' },
  { kg: 400, one: 'grand piano', many: 'grand pianos', emoji: '🎹' },
  { kg: 600, one: 'cow', many: 'cows', emoji: '🐄' },
  { kg: 1400, one: 'car', many: 'cars', emoji: '🚗' },
  { kg: 1500, one: 'hippo', many: 'hippos', emoji: '🦛' },
  { kg: 6000, one: 'elephant', many: 'elephants', emoji: '🐘' },
  { kg: 8000, one: 'T. rex', many: 'T. rexes', emoji: '🦖' },
  { kg: 12000, one: 'city bus', many: 'city buses', emoji: '🚌' },
  { kg: 150000, one: 'blue whale', many: 'blue whales', emoji: '🐋' },
];

export interface Equivalent {
  count: number;
  thing: string;
  emoji: string;
  /** "about 10 cows" */
  text: string;
}

/**
 * The weight as a number of something you can picture: the thing that comes out nearest to ten of
 * it — 6,240 kg is about 10 cows rather than 1 elephant or 208 golden retrievers.
 */
export function volumeEquivalent(kg: number): Equivalent | null {
  if (kg < 30) return null;
  const best = HEAVY_THINGS.filter((t) => kg / t.kg >= 1)
    .map((t) => ({ t, n: kg / t.kg }))
    .sort((a, b) => Math.abs(Math.log(a.n / 10)) - Math.abs(Math.log(b.n / 10)))[0];
  const count = best.n >= 10 ? Math.round(best.n) : Math.round(best.n * 10) / 10;
  const thing = count === 1 ? best.t.one : best.t.many;
  return { count, thing, emoji: best.t.emoji, text: `about ${count} ${thing}` };
}

const MILESTONES_KG = [1_000, 10_000, 50_000, 100_000, 150_000, 250_000, 500_000, 1_000_000];

/** Crossing a lifetime total with this session: "150 tonnes in total — a blue whale." */
export function lifetimeMilestone(beforeKg: number, afterKg: number): { kg: number; text: string } | null {
  const crossed = MILESTONES_KG.filter((m) => beforeKg < m && afterKg >= m).pop();
  if (!crossed) return null;
  const tonnes = crossed / 1000;
  const like = crossed === 150_000 ? ' — the weight of a blue whale' : '';
  return { kg: crossed, text: `You've now lifted ${tonnes.toLocaleString('en-US')} ${tonnes === 1 ? 'tonne' : 'tonnes'} in total${like}.` };
}

// --- Versus last time ---------------------------------------------------------------------------------

export interface Comparison {
  lastDate: string;
  volumeDeltaPct: number;
  repsDelta: number;
  minutesDelta: number;
}

/** This session against the last one with the same name, before it. Null for a first time. */
export function compareToLast(
  session: { workoutName: string; date: string; durationMin: number; exerciseLogs?: ExerciseLogEntry[]; light?: boolean },
  history: WorkoutLogEntry[],
  bodyweightKg: number,
): Comparison | null {
  if (session.light) return null; // less than last time was the idea
  const last = history
    .filter((w) => !w.readiness?.light && w.workoutName === session.workoutName && w.date <= session.date && (w.exerciseLogs?.length ?? 0) > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!last) return null;
  const reps = (logs?: ExerciseLogEntry[]) => (logs ?? []).reduce((t, l) => t + countedSets(l.sets).reduce((u, s) => u + s.reps, 0), 0);
  const before = sessionVolume(last.exerciseLogs, bodyweightKg);
  const now = sessionVolume(session.exerciseLogs, bodyweightKg);
  return {
    lastDate: last.date,
    volumeDeltaPct: before > 0 ? Math.round(((now - before) / before) * 100) : 0,
    repsDelta: reps(session.exerciseLogs) - reps(last.exerciseLogs),
    minutesDelta: session.durationMin - last.durationMin,
  };
}

// --- How it felt, and why ------------------------------------------------------------------------------

export type Feel = 1 | 2 | 3 | 4 | 5;
export const FEELS: { value: Feel; emoji: string; label: string }[] = [
  { value: 1, emoji: '😫', label: 'Rough' },
  { value: 2, emoji: '😕', label: 'Meh' },
  { value: 3, emoji: '🙂', label: 'OK' },
  { value: 4, emoji: '💪', label: 'Strong' },
  { value: 5, emoji: '🔥', label: 'On fire' },
];

export interface Factor {
  tone: 'good' | 'bad';
  text: string;
}

export interface FeelContext {
  date: string;
  exerciseLogs?: ExerciseLogEntry[];
  personalBests: number;
  comparison: Comparison | null;
  /** Earlier sessions, not including this one. */
  history: WorkoutLogEntry[];
  sleep: SleepEntry[];
  food: FoodEntry[];
  targets: { calories: number; proteinG: number };
}

function musclesOf(logs?: ExerciseLogEntry[]): Set<Muscle> {
  const out = new Set<Muscle>();
  for (const l of logs ?? []) {
    const ex = findExercise(l.exerciseId);
    for (const m of (ex && musclesFor(ex)?.primary) ?? []) out.add(m);
  }
  return out;
}

/**
 * What likely made the session go the way it did, from what the app already knows: personal bests
 * and the change from last time; the night's sleep; the day before's protein and calories; rest
 * since the last session, and whether these muscles were trained in the last two days.
 */
export function feelFactors(c: FeelContext): Factor[] {
  const f: Factor[] = [];
  if (c.personalBests > 0) f.push({ tone: 'good', text: `${c.personalBests} new personal ${c.personalBests === 1 ? 'best' : 'bests'}` });
  if (c.comparison && c.comparison.volumeDeltaPct >= 5) f.push({ tone: 'good', text: `${c.comparison.volumeDeltaPct}% more weight lifted than last time` });
  if (c.comparison && c.comparison.volumeDeltaPct <= -10) f.push({ tone: 'bad', text: `${-c.comparison.volumeDeltaPct}% less weight lifted than last time` });

  const slept = c.sleep.find((s) => s.date === c.date)?.hours;
  if (slept !== undefined && slept >= 7) f.push({ tone: 'good', text: `You slept ${slept} h` });
  if (slept !== undefined && slept < 6) f.push({ tone: 'bad', text: `Only ${slept} h of sleep last night` });

  const yesterday = addDaysISO(c.date, -1);
  const ate = c.food.filter((e) => e.date === yesterday);
  if (ate.length >= 2) {
    const protein = Math.round(ate.reduce((t, e) => t + e.proteinG * e.quantity, 0));
    const kcal = Math.round(ate.reduce((t, e) => t + e.calories * e.quantity, 0));
    if (protein >= c.targets.proteinG * 0.9) f.push({ tone: 'good', text: `Protein on target yesterday (${protein} g)` });
    else if (protein < c.targets.proteinG * 0.6) f.push({ tone: 'bad', text: `Low protein yesterday (${protein} g of ${Math.round(c.targets.proteinG)} g)` });
    if (kcal < c.targets.calories - 500) f.push({ tone: 'bad', text: `${c.targets.calories - kcal} kcal under target yesterday` });
  }

  const trainedOn = new Set(c.history.filter((w) => w.date < c.date).map((w) => w.date));
  let streak = 0;
  while (trainedOn.has(addDaysISO(c.date, -(streak + 1)))) streak++;
  const lastDate = [...trainedOn].sort().pop();
  if (streak >= 2) f.push({ tone: 'bad', text: `${ordinal(streak + 1)} day of training in a row` });
  else if (lastDate) {
    const gap = Math.round((Date.parse(c.date) - Date.parse(lastDate)) / 86_400_000) - 1;
    if (gap >= 7) f.push({ tone: 'bad', text: `First session in ${gap + 1} days` });
    else if (gap >= 1) f.push({ tone: 'good', text: `${gap} rest ${gap === 1 ? 'day' : 'days'} before this` });
  }

  // Muscles trained before they'd recovered, by the same estimate as the recovery map.
  const now = musclesOf(c.exerciseLogs);
  const tired = recoveryMap(c.history.filter((w) => w.date < c.date), c.sleep, c.date).filter((r) => r.status !== 'ready' && now.has(r.muscle));
  if (tired.length) {
    const date = tired.map((r) => r.lastTrained!.date).sort().pop()!;
    const same = tired.filter((r) => r.lastTrained!.date === date).slice(0, 2);
    const back = Math.round((Date.parse(c.date) - Date.parse(date)) / 86_400_000);
    f.push({ tone: 'bad', text: `${capitalise(same.map((r) => r.label.toLowerCase()).join(' and '))} ${same.length === 1 && !/s$/.test(same[0].label) ? 'was' : 'were'} still recovering from ${back === 1 ? 'yesterday' : `${back} days ago`}` });
  }
  return f;
}

/**
 * Once there are enough rated sessions, what tends to go with the good ones: sleep, protein the day
 * before, a rest day before. Needs three sessions either side of the line, and a real difference.
 */
export function feelPattern(rated: { log: WorkoutLogEntry; feel: number }[], sleep: SleepEntry[], food: FoodEntry[], targets: { proteinG: number }): string | null {
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const split = (test: (log: WorkoutLogEntry) => boolean | null) => {
    const yes: number[] = [];
    const no: number[] = [];
    for (const { log, feel } of rated) {
      const t = test(log);
      if (t === null) continue;
      (t ? yes : no).push(feel);
    }
    return yes.length >= 3 && no.length >= 3 ? { diff: avg(yes) - avg(no), yes: avg(yes), no: avg(no) } : null;
  };
  const datesTrained = new Set(rated.map((r) => r.log.date));
  const candidates = [
    {
      s: split((log) => {
        const h = sleep.find((x) => x.date === log.date)?.hours;
        return h === undefined ? null : h >= 7;
      }),
      say: 'after 7+ hours of sleep',
    },
    { s: split((log) => (log.readiness ? log.readiness.score >= 7 : null)), say: 'when you check in at 7 or more' },
    {
      s: split((log) => {
        const ate = food.filter((e) => e.date === addDaysISO(log.date, -1));
        if (ate.length < 2) return null;
        return ate.reduce((t, e) => t + e.proteinG * e.quantity, 0) >= targets.proteinG * 0.9;
      }),
      say: 'when you hit your protein the day before',
    },
    { s: split((log) => !datesTrained.has(addDaysISO(log.date, -1))), say: 'after a rest day' },
  ].filter((c) => c.s && c.s.diff >= 0.7);
  if (!candidates.length) return null;
  const best = candidates.sort((a, b) => b.s!.diff - a.s!.diff)[0];
  return `Your sessions feel better ${best.say}: ${best.s!.yes.toFixed(1)} vs ${best.s!.no.toFixed(1)} out of 5.`;
}

function ordinal(n: number): string {
  return n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
