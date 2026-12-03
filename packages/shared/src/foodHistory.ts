import type { FoodEntry, MealType } from './types';

/**
 * A food the user has eaten before, ready to log again.
 *
 * Deliberately not the original FoodEntry: re-logging must create a new entry with today's date
 * and a fresh id, so this carries only the nutrition, never the identity of the old row.
 */
export type RecentFood = Omit<FoodEntry, 'id' | 'loggedAt' | 'date' | 'meal'>;

/** Same food, however it was entered. Serving matters — 100g of rice isn't a bowl of rice. */
function identityOf(entry: FoodEntry): string {
  return [entry.name.trim().toLowerCase(), entry.brand?.trim().toLowerCase() ?? '', entry.servingLabel ?? '']
    .join('|');
}

function toRecent(entry: FoodEntry): RecentFood {
  const { id: _id, loggedAt: _loggedAt, date: _date, meal: _meal, ...food } = entry;
  return food;
}

/**
 * The foods this user actually eats, most recent first, ready for one-tap re-logging.
 *
 * People eat the same twenty things. Re-entering them by hand — or re-scanning the same
 * barcode every morning — is what makes nutrition logging collapse in week two, and week two
 * is what decides whether a subscription gets a second month. This is the cheapest possible
 * fix: the data is already there, it just was never offered back.
 *
 * Foods previously eaten in the *same* meal slot come first, because that's overwhelmingly what
 * someone opening "add breakfast" wants; the rest fill in behind so the list is still useful for
 * a meal they've never logged before.
 */
export function recentFoods(entries: FoodEntry[], meal: MealType, limit = 12): RecentFood[] {
  // Newest first, so the first time an identity is seen is its most recent logging — and the
  // nutrition kept is the latest version, not a stale one from months ago.
  const newestFirst = [...entries].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));

  const sameMeal: RecentFood[] = [];
  const otherMeals: RecentFood[] = [];
  const seen = new Set<string>();

  for (const entry of newestFirst) {
    const identity = identityOf(entry);
    if (seen.has(identity)) continue;
    seen.add(identity);
    (entry.meal === meal ? sameMeal : otherMeals).push(toRecent(entry));
    if (sameMeal.length >= limit) break;
  }

  return [...sameMeal, ...otherMeals].slice(0, limit);
}

/**
 * Everything logged to one meal on one day, as re-loggable foods.
 *
 * Powers "repeat yesterday" — the single most common logging action there is, because most
 * people's breakfast doesn't change.
 */
export function foodsFromDay(entries: FoodEntry[], date: string, meal: MealType): RecentFood[] {
  return entries.filter((e) => e.date === date && e.meal === meal).map(toRecent);
}

/** How far back a habit is looked for: long enough to see a pattern, short enough to follow a change. */
export const USUAL_WINDOW_DAYS = 28;
/** A food is part of the usual meal when it's in at least this share of the days that meal was logged… */
const USUAL_SHARE = 0.5;
/** …and on at least this many of them — twice is a coincidence. */
const USUAL_MIN_DAYS = 3;

export interface UsualMeal {
  meal: MealType;
  /** The foods, as most recently logged, ready to log again. */
  foods: RecentFood[];
  /** On how many of the logged days this meal included every one of these foods… */
  days: number;
  /** …out of how many days the meal was logged at all in the window. */
  ofDays: number;
  calories: number;
}

/**
 * The meal someone keeps eating, so it can be offered back as one tap.
 *
 * Most people have a usual breakfast, and many a usual lunch, but rarely an identical one: oats
 * and a coffee most days, a banana now and then. So this doesn't look for a repeated plate; it
 * takes the foods that turn up in at least half of the logged days for that meal (and on three
 * days or more), and offers those together. The banana stays out until it's a habit too.
 *
 * Only days before `today` count, so logging the meal today doesn't change what's suggested for
 * today. Null when there's no clear habit — a guess here would be one more thing to dismiss.
 */
export function usualMeal(entries: FoodEntry[], meal: MealType, today: string): UsualMeal | null {
  const from = shiftDays(today, -USUAL_WINDOW_DAYS);
  const days = new Map<string, Map<string, FoodEntry>>(); // date -> identity -> newest entry that day
  for (const e of entries) {
    if (e.meal !== meal || e.date >= today || e.date < from) continue;
    const day = days.get(e.date) ?? new Map<string, FoodEntry>();
    const id = identityOf(e);
    const prev = day.get(id);
    if (!prev || e.loggedAt > prev.loggedAt) day.set(id, e);
    days.set(e.date, day);
  }
  const ofDays = days.size;
  if (ofDays < USUAL_MIN_DAYS) return null;

  const count = new Map<string, number>();
  const newest = new Map<string, FoodEntry>();
  for (const day of days.values()) {
    for (const [id, e] of day) {
      count.set(id, (count.get(id) ?? 0) + 1);
      const prev = newest.get(id);
      if (!prev || e.loggedAt > prev.loggedAt) newest.set(id, e);
    }
  }
  const usual = [...count.entries()]
    .filter(([, n]) => n >= USUAL_MIN_DAYS && n / ofDays >= USUAL_SHARE)
    .sort((a, b) => b[1] - a[1] || newest.get(a[0])!.loggedAt.localeCompare(newest.get(b[0])!.loggedAt))
    .map(([id]) => id);
  if (usual.length === 0) return null;

  const together = [...days.values()].filter((day) => usual.every((id) => day.has(id))).length;
  // Foods that are each habits but are rarely eaten together aren't one meal: keep the most common
  // alone rather than suggest a combination that has hardly ever happened.
  const ids = together >= USUAL_MIN_DAYS ? usual : usual.slice(0, 1);
  const foods = ids.map((id) => toRecent(newest.get(id)!));
  return {
    meal,
    foods,
    days: ids.length === usual.length ? together : count.get(ids[0])!,
    ofDays,
    calories: Math.round(foods.reduce((s, f) => s + f.calories * f.quantity, 0)),
  };
}

function shiftDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** The meal someone is most likely about to eat at this hour — what to put in front of them first. */
export function mealForHour(hour: number): MealType {
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}
