import { describe, expect, it } from 'vitest';
import { mealForHour, usualMeal } from './foodHistory';
import type { FoodEntry, MealType } from './types';

const TODAY = '2026-12-03';
let n = 0;
const day = (back: number) => {
  const d = new Date(Date.UTC(2026, 11, 3 - back));
  return d.toISOString().slice(0, 10);
};
const food = (back: number, name: string, calories: number, meal: MealType = 'breakfast', servingLabel = 'bowl'): FoodEntry => ({
  id: `e${++n}`, date: day(back), meal, name, quantity: 1, servingLabel, calories, proteinG: 10, carbsG: 30, fatG: 5, source: 'manual',
  loggedAt: `${day(back)}T07:${String(n % 60).padStart(2, '0')}:00Z`,
});

describe('usualMeal', () => {
  it('finds the breakfast eaten most days, even when it varies a little', () => {
    const entries = [1, 2, 3, 4, 5, 6].flatMap((b) => [food(b, 'Oats', 300), food(b, 'Flat white', 120), ...(b === 2 ? [food(b, 'Banana', 105)] : [])]);
    const u = usualMeal(entries, 'breakfast', TODAY)!;
    expect(u.foods.map((f) => f.name)).toEqual(['Oats', 'Flat white']);
    expect(u).toMatchObject({ days: 6, ofDays: 6, calories: 420 });
  });

  it('needs at least three days — twice is a coincidence', () => {
    const entries = [1, 2].flatMap((b) => [food(b, 'Oats', 300)]);
    expect(usualMeal(entries, 'breakfast', TODAY)).toBeNull();
  });

  it('needs the food in at least half of the days the meal was logged', () => {
    const entries = [1, 2, 3, 4, 5, 6, 7].map((b) => food(b, b <= 3 ? 'Eggs' : `Something ${b}`, 300));
    // Eggs on 3 of 7 days: not a habit.
    expect(usualMeal(entries, 'breakfast', TODAY)).toBeNull();
  });

  it('keeps each meal separate', () => {
    const entries = [1, 2, 3].flatMap((b) => [food(b, 'Oats', 300), food(b, 'Chicken wrap', 520, 'lunch')]);
    expect(usualMeal(entries, 'lunch', TODAY)!.foods.map((f) => f.name)).toEqual(['Chicken wrap']);
  });

  it('only looks back four weeks, and never counts today', () => {
    const old = [40, 41, 42, 43].map((b) => food(b, 'Porridge', 250));
    const todays = [0].map((b) => food(b, 'Porridge', 250));
    expect(usualMeal([...old, ...todays], 'breakfast', TODAY)).toBeNull();
  });

  it('offers the most recent version of a food — today’s recipe, not last month’s', () => {
    const entries = [5, 4, 3, 2].map((b, i) => food(b, 'Smoothie', 200 + i * 10));
    expect(usualMeal(entries, 'breakfast', TODAY)!.foods[0].calories).toBe(230);
  });

  it('treats a different serving as a different food', () => {
    const entries = [1, 2, 3, 4].map((b) => food(b, 'Rice', 200, 'lunch', b % 2 ? '1 cup' : '2 cups'));
    expect(usualMeal(entries, 'lunch', TODAY)).toBeNull();
  });

  it('two habits that are rarely eaten together: offers the more common one alone', () => {
    // Yogurt on 4 of 6 days, eggs on 3 of 6, together on 1.
    const entries = [
      ...[1, 2, 3, 4].map((b) => food(b, 'Yogurt', 150)),
      ...[4, 5, 6].map((b) => food(b, 'Eggs', 200)),
    ];
    const u = usualMeal(entries, 'breakfast', TODAY)!;
    expect(u.foods.map((f) => f.name)).toEqual(['Yogurt']);
    expect(u).toMatchObject({ days: 4, ofDays: 6 });
  });

  it('counts a food logged twice in one day once', () => {
    const entries = [1, 2].flatMap((b) => [food(b, 'Coffee', 5), food(b, 'Coffee', 5)]);
    expect(usualMeal(entries, 'breakfast', TODAY)).toBeNull();
  });
});

describe('mealForHour', () => {
  it('maps the time of day to the meal', () => {
    expect([7, 10, 11, 15, 16, 20, 21, 23].map(mealForHour)).toEqual(['breakfast', 'breakfast', 'lunch', 'lunch', 'dinner', 'dinner', 'snack', 'snack']);
  });
});
