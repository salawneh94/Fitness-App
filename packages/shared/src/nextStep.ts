import type { MealType } from './types';
import { mealForHour } from './foodHistory';

export type NextStep =
  | { kind: 'weigh_in' }
  | { kind: 'meal'; meal: MealType }
  | { kind: 'workout'; name: string; exercises: number }
  | { kind: 'protein'; proteinLeft: number }
  | { kind: 'water'; behindMl: number };

export interface DayState {
  /** Local hour, 0–23. */
  hour: number;
  today: string;
  /** Meals with something logged today. */
  loggedMeals: MealType[];
  /** Every date with a weigh-in. */
  weighInDates: string[];
  /** Today's planned workout, if it has exercises. */
  workoutToday: { name: string; exercises: number } | null;
  trainedToday: boolean;
  proteinLeft: number;
  waterMl: number;
  waterTargetMl: number;
}

/** Protein still to eat by the evening before it's worth a nudge. */
const PROTEIN_NUDGE_G = 30;
/** How far behind the day's water pace before it's worth a nudge. */
const WATER_BEHIND_ML = 500;

/**
 * The one thing most worth doing right now — so opening the app answers "what now?" in a glance.
 *
 * In order: the morning weigh-in (only for someone who weighs in regularly: twice or more in the
 * last two weeks — a daily nudge would nag a weekly weigher); then the meal that fits the hour, if
 * it isn't logged; then today's workout, if it isn't done; then, from 5 p.m., protein when 30 g or
 * more is still to go; then water, when half a litre or more behind an even pace from 8 a.m. to
 * 8 p.m. Null when none of it applies: the day is on track.
 */
export function nextStep(s: DayState): NextStep | null {
  const { hour } = s;
  if (hour >= 5 && hour < 11 && !s.weighInDates.includes(s.today)) {
    const from = shiftDays(s.today, -14);
    const recent = s.weighInDates.filter((d) => d >= from && d < s.today).length;
    if (recent >= 2) return { kind: 'weigh_in' };
  }
  const meal = mealForHour(hour);
  if (hour >= 5 && meal !== 'snack' && !s.loggedMeals.includes(meal)) return { kind: 'meal', meal };
  if (s.workoutToday && !s.trainedToday && hour >= 5 && hour < 21) return { kind: 'workout', ...s.workoutToday };
  if (hour >= 17 && s.proteinLeft >= PROTEIN_NUDGE_G) return { kind: 'protein', proteinLeft: Math.round(s.proteinLeft) };
  if (hour >= 10 && hour < 22 && s.waterTargetMl > 0) {
    const pace = s.waterTargetMl * Math.min(1, (hour - 8) / 12);
    const behind = pace - s.waterMl;
    if (behind >= WATER_BEHIND_ML) return { kind: 'water', behindMl: Math.round(behind / 50) * 50 };
  }
  return null;
}

function shiftDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}
