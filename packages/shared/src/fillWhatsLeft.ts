import type { FoodEntry, MealType } from './types';
import type { RecentFood } from './foodHistory';

/** How far back to look for foods this person actually eats. */
const WINDOW_DAYS = 28;
/** A food has to have been eaten on this many days to be suggested: one-offs aren't "your" foods. */
const MIN_DAYS = 2;
/** At most this many foods in a suggestion — more is a meal plan, not a nudge. */
const MAX_FOODS = 3;
/** Only the most-eaten foods are considered, which keeps the search small and the picks familiar. */
const CANDIDATES = 20;
/** Below this many calories left, there's nothing worth filling. */
export const FILL_MIN_CALORIES = 150;

export interface FillSuggestion {
  foods: RecentFood[];
  calories: number;
  proteinG: number;
  /** What's left to fill, as asked. */
  left: { calories: number; proteinG: number };
}

interface Candidate {
  food: RecentFood;
  calories: number;
  proteinG: number;
  days: number;
  /** Eaten at this meal before. */
  fits: boolean;
}

/**
 * Foods this person already eats that would close the gap between what they've had today and
 * their targets: "40 g protein and 500 kcal left — your chicken wrap and a Greek yogurt."
 *
 * Only foods eaten on two or more days in the last four weeks are considered, each at the serving
 * last logged, so every suggestion is something already in the kitchen. Up to three of them are
 * chosen to land close to the calories left without going over by more than a little, and to
 * cover the protein left — protein counts double, because it's the target people most often miss
 * and the one that matters most for keeping muscle. Foods eaten at `meal` before get a small edge.
 *
 * Null when less than FILL_MIN_CALORIES is left, or nothing familiar fits.
 */
export function fillWhatsLeft(
  entries: FoodEntry[],
  left: { calories: number; proteinG: number },
  meal: MealType,
  today: string,
): FillSuggestion | null {
  const kcalLeft = Math.round(left.calories);
  const proteinLeft = Math.max(0, Math.round(left.proteinG));
  if (kcalLeft < FILL_MIN_CALORIES) return null;

  const from = shiftDays(today, -WINDOW_DAYS);
  const byFood = new Map<string, { newest: FoodEntry; days: Set<string>; meals: Set<MealType> }>();
  for (const e of entries) {
    if (e.date >= today || e.date < from || e.calories <= 0) continue;
    const id = [e.name.trim().toLowerCase(), e.brand?.trim().toLowerCase() ?? '', e.servingLabel ?? ''].join('|');
    const f = byFood.get(id) ?? { newest: e, days: new Set<string>(), meals: new Set<MealType>() };
    if (e.loggedAt > f.newest.loggedAt) f.newest = e;
    f.days.add(e.date);
    f.meals.add(e.meal);
    byFood.set(id, f);
  }

  const candidates: Candidate[] = [...byFood.values()]
    .filter((f) => f.days.size >= MIN_DAYS)
    .sort((a, b) => b.days.size - a.days.size || b.newest.loggedAt.localeCompare(a.newest.loggedAt))
    .slice(0, CANDIDATES)
    .map((f) => {
      const { id: _i, loggedAt: _l, date: _d, meal: _m, ...food } = f.newest;
      return {
        food,
        calories: food.calories * food.quantity,
        proteinG: food.proteinG * food.quantity,
        days: f.days.size,
        fits: f.meals.has(meal),
      };
    })
    // A single food bigger than everything that's left can't be part of any answer.
    .filter((c) => c.calories <= kcalLeft * 1.1);
  if (candidates.length === 0) return null;

  let best: { pick: Candidate[]; score: number } | null = null;
  const consider = (pick: Candidate[]) => {
    const kcal = pick.reduce((s, c) => s + c.calories, 0);
    // Over by more than 10% isn't filling what's left; under 60% leaves most of it unfilled.
    if (kcal > kcalLeft * 1.1 || kcal < kcalLeft * 0.6) return;
    const protein = pick.reduce((s, c) => s + c.proteinG, 0);
    const kcalMiss = Math.abs(kcalLeft - kcal) / kcalLeft;
    const proteinMiss = proteinLeft > 0 ? Math.max(0, proteinLeft - protein) / proteinLeft : 0;
    const familiarity = pick.filter((c) => c.fits).length / pick.length;
    // Fewer foods is easier: a small nudge toward one or two over three.
    const score = kcalMiss + 2 * proteinMiss - 0.1 * familiarity + 0.03 * pick.length;
    if (!best || score < best.score - 1e-9) best = { pick, score };
  };
  const n = candidates.length;
  for (let i = 0; i < n; i++) {
    consider([candidates[i]]);
    for (let j = i + 1; j < n; j++) {
      consider([candidates[i], candidates[j]]);
      if (MAX_FOODS < 3) continue;
      for (let k = j + 1; k < n; k++) consider([candidates[i], candidates[j], candidates[k]]);
    }
  }
  if (!best) return null;
  const pick = (best as { pick: Candidate[] }).pick;
  return {
    foods: pick.map((c) => c.food),
    calories: Math.round(pick.reduce((s, c) => s + c.calories, 0)),
    proteinG: Math.round(pick.reduce((s, c) => s + c.proteinG, 0)),
    left: { calories: kcalLeft, proteinG: proteinLeft },
  };
}

function shiftDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}
