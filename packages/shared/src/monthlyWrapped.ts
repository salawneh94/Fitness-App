import type { FoodEntry, SleepEntry, StepsEntry, WeightEntry, WorkoutLogEntry } from './types';
import { sessionVolume, volumeEquivalent, feelPattern, type Equivalent } from './sessionRecap';
import { muscleShare, MUSCLE_LABELS, type Muscle } from './muscles';
import { findExercise } from './data/exercises';
import { recordsForLog } from './records';
import { workingSets } from './sets';
import { addDaysISO, parseISODate } from './calc';

/** Fewer sessions than this in a month and there isn't a story to tell. */
export const WRAPPED_MIN_SESSIONS = 3;

export interface WrappedInput {
  /** 'YYYY-MM' */
  month: string;
  workouts: WorkoutLogEntry[];
  food: FoodEntry[];
  sleep: SleepEntry[];
  steps: StepsEntry[];
  weights: WeightEntry[];
  bodyweightKg: number;
  targets: { calories: number; proteinG: number };
}

export interface Persona {
  title: string;
  emoji: string;
  line: string;
}

export interface MonthlyWrapped {
  month: string;
  /** "November" */
  monthName: string;
  /** "November 2026" */
  label: string;
  sessions: number;
  minutes: number;
  /** Weekday most often trained, "Monday" — null when there's no clear favourite. */
  favouriteDay: string | null;
  /** Longest run of consecutive days with a session. */
  longestStreakDays: number;
  /** Weeks of the month (Mon–Sun, touching the month) with at least one session, out of how many — and which. */
  activeWeeks: { active: number; of: number; trained: boolean[] };
  volumeKg: number;
  equivalent: Equivalent | null;
  /** Every muscle trained, biggest share first; topMuscles is the first three. */
  muscles: { muscle: Muscle; label: string; percent: number }[];
  topMuscles: { muscle: Muscle; label: string; percent: number }[];
  personalBests: number;
  /** The lift that went up most against everything before the month. */
  biggestGain: { exerciseName: string; fromKg: number; toKg: number } | null;
  cardio: { sessions: number; minutes: number; km: number } | null;
  feel: { average: number; rated: number; pattern: string | null } | null;
  nutrition: { daysLogged: number; proteinDays: number; avgCalories: number } | null;
  steps: { total: number; dailyAverage: number; best: { date: string; steps: number } } | null;
  sleep: { averageHours: number; nights: number } | null;
  weight: { startKg: number; endKg: number; changeKg: number } | null;
  vsLastMonth: { sessionsDelta: number; volumePct: number | null } | null;
  persona: Persona;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const inMonth = (iso: string, month: string) => iso.startsWith(`${month}-`);
const round1 = (n: number) => Math.round(n * 10) / 10;

export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function monthLabel(month: string): { monthName: string; label: string } {
  const d = parseISODate(`${month}-01`);
  const monthName = d.toLocaleDateString('en-US', { month: 'long' });
  return { monthName, label: `${monthName} ${d.getFullYear()}` };
}

/** Heaviest working set of an exercise across some sessions. */
function topWeight(logs: WorkoutLogEntry[], exerciseId: string): number {
  let top = 0;
  for (const w of logs) for (const e of w.exerciseLogs ?? []) if (e.exerciseId === exerciseId) for (const s of workingSets(e.sets)) top = Math.max(top, s.weightKg);
  return top;
}

function choosePersona(w: Omit<MonthlyWrapped, 'persona'>): Persona {
  if (w.sessions >= 16) return { title: 'The Machine', emoji: '🤖', line: 'Four sessions a week, week after week. Nothing got in the way.' };
  if (w.personalBests >= 6) return { title: 'PR Hunter', emoji: '🏆', line: `${w.personalBests} personal bests in one month. The bar keeps moving up.` };
  if ((w.cardio?.km ?? 0) >= 40) return { title: 'Endurance Engine', emoji: '🏃', line: `${w.cardio!.km} km covered. Your heart is thanking you.` };
  if ((w.nutrition?.proteinDays ?? 0) >= 20) return { title: 'Protein Pro', emoji: '🥩', line: `Protein on target ${w.nutrition!.proteinDays} days. That's where the muscle comes from.` };
  if (w.activeWeeks.active === w.activeWeeks.of && w.activeWeeks.of >= 4) return { title: 'The Regular', emoji: '📅', line: 'Not one week missed. Consistency is the whole secret.' };
  if (w.volumeKg >= 60000) return { title: 'Heavy Lifter', emoji: '🏋️', line: 'Tonnes moved, week in, week out.' };
  return { title: 'Building Momentum', emoji: '🌱', line: 'Every month builds the next one. Keep stacking.' };
}

/** A month of training told back: the numbers, the highlights, and who you were. Null if too quiet. */
export function monthlyWrapped(input: WrappedInput): MonthlyWrapped | null {
  const { month, bodyweightKg, targets } = input;
  const sessions = input.workouts.filter((w) => inMonth(w.date, month)).sort((a, b) => a.date.localeCompare(b.date));
  if (sessions.length < WRAPPED_MIN_SESSIONS) return null;
  const before = input.workouts.filter((w) => w.date < `${month}-01`);
  const { monthName, label } = monthLabel(month);

  // Rhythm.
  const days = [...new Set(sessions.map((s) => s.date))].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = addDaysISO(days[i - 1], 1) === days[i] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const byWeekday = new Map<number, number>();
  for (const d of days) byWeekday.set(parseISODate(d).getDay(), (byWeekday.get(parseISODate(d).getDay()) ?? 0) + 1);
  const ranked = [...byWeekday.entries()].sort((a, b) => b[1] - a[1]);
  const favouriteDay = ranked.length && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? WEEKDAYS[ranked[0][0]] : null;
  const first = parseISODate(`${month}-01`);
  const monday = addDaysISO(`${month}-01`, -((first.getDay() + 6) % 7));
  const weeks: string[] = [];
  for (let w = monday; inMonth(w, month) || w < `${month}-01`; w = addDaysISO(w, 7)) weeks.push(w);
  const trained = weeks.map((w) => days.some((d) => d >= w && d <= addDaysISO(w, 6)));

  // Lifting.
  const volumeKg = sessions.reduce((t, s) => t + sessionVolume(s.exerciseLogs, bodyweightKg), 0);
  const items = sessions.flatMap((s) => (s.exerciseLogs ?? []).flatMap((e) => {
    const ex = findExercise(e.exerciseId);
    return ex ? [{ exercise: ex, sets: workingSets(e.sets).length + e.sets.filter((x) => x.kind === 'drop').length }] : [];
  }));
  const muscles = muscleShare(items).map((m) => ({ muscle: m.muscle, label: MUSCLE_LABELS[m.muscle], percent: m.percent }));
  const topMuscles = muscles.slice(0, 3);
  const personalBests = sessions.reduce((t, s) => t + recordsForLog(s, input.workouts, 'metric').length, 0);
  let biggestGain: MonthlyWrapped['biggestGain'] = null;
  const lifted = new Map<string, string>();
  for (const s of sessions) for (const e of s.exerciseLogs ?? []) lifted.set(e.exerciseId, e.exerciseName);
  for (const [id, name] of lifted) {
    const from = topWeight(before, id);
    const to = topWeight(sessions, id);
    if (from > 0 && to > from && (!biggestGain || to - from > biggestGain.toKg - biggestGain.fromKg)) biggestGain = { exerciseName: name, fromKg: from, toKg: to };
  }

  // Cardio.
  const cardioEntries = sessions.flatMap((s) => s.cardio ?? []);
  const cardio = cardioEntries.length
    ? { sessions: sessions.filter((s) => s.cardio?.length).length, minutes: cardioEntries.reduce((t, c) => t + c.durationMin, 0), km: round1(cardioEntries.reduce((t, c) => t + (c.distanceKm ?? 0), 0)) }
    : null;

  // How it felt.
  const rated = sessions.filter((s) => s.feel);
  const feel = rated.length
    ? {
        average: round1(rated.reduce((t, s) => t + s.feel!, 0) / rated.length),
        rated: rated.length,
        pattern: feelPattern(input.workouts.filter((w) => w.feel && w.date <= `${month}-31`).map((w) => ({ log: w, feel: w.feel! })), input.sleep, input.food, targets),
      }
    : null;

  // Food, steps, sleep, weight.
  const foodByDay = new Map<string, { kcal: number; protein: number }>();
  for (const f of input.food.filter((f) => inMonth(f.date, month))) {
    const d = foodByDay.get(f.date) ?? { kcal: 0, protein: 0 };
    d.kcal += f.calories * f.quantity;
    d.protein += f.proteinG * f.quantity;
    foodByDay.set(f.date, d);
  }
  const foodDays = [...foodByDay.values()];
  const nutrition = foodDays.length >= 5
    ? { daysLogged: foodDays.length, proteinDays: foodDays.filter((d) => d.protein >= targets.proteinG * 0.9).length, avgCalories: Math.round(foodDays.reduce((t, d) => t + d.kcal, 0) / foodDays.length) }
    : null;
  const stepDays = input.steps.filter((s) => inMonth(s.date, month) && s.steps > 0);
  const steps = stepDays.length
    ? (() => {
        const total = stepDays.reduce((t, s) => t + s.steps, 0);
        const best = stepDays.reduce((a, b) => (b.steps > a.steps ? b : a));
        return { total, dailyAverage: Math.round(total / stepDays.length), best: { date: best.date, steps: best.steps } };
      })()
    : null;
  const nights = input.sleep.filter((s) => inMonth(s.date, month) && s.hours > 0);
  const sleep = nights.length >= 5 ? { averageHours: round1(nights.reduce((t, s) => t + s.hours, 0) / nights.length), nights: nights.length } : null;
  const weighIns = input.weights.filter((w) => inMonth(w.date, month)).sort((a, b) => a.date.localeCompare(b.date));
  const weight = weighIns.length >= 2
    ? { startKg: weighIns[0].weightKg, endKg: weighIns.at(-1)!.weightKg, changeKg: round1(weighIns.at(-1)!.weightKg - weighIns[0].weightKg) }
    : null;

  // Against last month.
  const last = input.workouts.filter((w) => inMonth(w.date, previousMonth(month)));
  const lastVolume = last.reduce((t, s) => t + sessionVolume(s.exerciseLogs, bodyweightKg), 0);
  const vsLastMonth = last.length
    ? { sessionsDelta: sessions.length - last.length, volumePct: lastVolume > 0 ? Math.round(((volumeKg - lastVolume) / lastVolume) * 100) : null }
    : null;

  const wrapped: Omit<MonthlyWrapped, 'persona'> = {
    month, monthName, label,
    sessions: sessions.length,
    minutes: sessions.reduce((t, s) => t + s.durationMin, 0),
    favouriteDay,
    longestStreakDays: longest,
    activeWeeks: { active: trained.filter(Boolean).length, of: weeks.length, trained },
    volumeKg, equivalent: volumeEquivalent(volumeKg), muscles, topMuscles, personalBests, biggestGain,
    cardio, feel, nutrition, steps, sleep, weight, vsLastMonth,
  };
  return { ...wrapped, persona: choosePersona(wrapped) };
}

/** Finished months with enough in them for a Wrapped, newest first. */
export function wrappedMonths(workouts: WorkoutLogEntry[], today: string): string[] {
  const current = today.slice(0, 7);
  const counts = new Map<string, number>();
  for (const w of workouts) {
    const m = w.date.slice(0, 7);
    if (m < current) counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= WRAPPED_MIN_SESSIONS).map(([m]) => m).sort().reverse();
}

/** In the first ten days of a month, last month's Wrapped — if there is one — is news. */
export function wrappedDue(workouts: WorkoutLogEntry[], today: string): string | null {
  if (Number(today.slice(8, 10)) > 10) return null;
  const last = previousMonth(today.slice(0, 7));
  return wrappedMonths(workouts, today).includes(last) ? last : null;
}
