import { describe, expect, it } from 'vitest';
import { fillWhatsLeft } from './fillWhatsLeft';
import type { FoodEntry, MealType } from './types';

const TODAY = '2026-12-03';
let n = 0;
const day = (back: number) => new Date(Date.UTC(2026, 11, 3 - back)).toISOString().slice(0, 10);
const food = (back: number, name: string, calories: number, proteinG: number, meal: MealType = 'snack', quantity = 1): FoodEntry => ({
  id: `e${++n}`, date: day(back), meal, name, quantity, servingLabel: 'serving', calories, proteinG, carbsG: 20, fatG: 5, source: 'manual',
  loggedAt: `${day(back)}T12:${String(n % 60).padStart(2, '0')}:00Z`,
});
/** The same food on each of these days back. */
const eaten = (days: number[], name: string, kcal: number, protein: number, meal: MealType = 'snack', quantity = 1) =>
  days.map((b) => food(b, name, kcal, protein, meal, quantity));

describe('fillWhatsLeft', () => {
  const history = [
    ...eaten([1, 3, 5], 'Chicken wrap', 450, 35, 'dinner'),
    ...eaten([1, 2, 4, 6], 'Greek yogurt', 120, 15),
    ...eaten([2, 4], 'Crisps', 250, 3),
    ...eaten([3, 6, 9], 'Pasta bake', 700, 25, 'dinner'),
  ];

  it('picks familiar foods that land on the calories and cover the protein', () => {
    const s = fillWhatsLeft(history, { calories: 580, proteinG: 50 }, 'dinner', TODAY)!;
    expect(s.foods.map((f) => f.name).sort()).toEqual(['Chicken wrap', 'Greek yogurt']);
    expect(s).toMatchObject({ calories: 570, proteinG: 50, left: { calories: 580, proteinG: 50 } });
  });

  it('prefers protein over an exact calorie match', () => {
    // Wrap + crisps (700) is closer to 720 than wrap + yogurt (570) — but leaves 20 g of protein short.
    const s = fillWhatsLeft(history, { calories: 720, proteinG: 50 }, 'dinner', TODAY)!;
    expect(s.foods.map((f) => f.name)).toContain('Greek yogurt');
    expect(s.foods.map((f) => f.name)).not.toContain('Crisps');
  });

  it('never goes far over what is left', () => {
    const s = fillWhatsLeft(history, { calories: 300, proteinG: 10 }, 'snack', TODAY)!;
    expect(s.calories).toBeLessThanOrEqual(330);
    expect(s.foods.every((f) => f.name !== 'Pasta bake' && f.name !== 'Chicken wrap')).toBe(true);
  });

  it('uses the serving last logged', () => {
    const s = fillWhatsLeft([...eaten([1, 2], 'Greek yogurt', 120, 15, 'snack', 2)], { calories: 250, proteinG: 30 }, 'snack', TODAY)!;
    expect(s.foods[0].quantity).toBe(2);
    expect(s).toMatchObject({ calories: 240, proteinG: 30 });
  });

  it('only suggests foods eaten on two days or more, in the last four weeks, before today', () => {
    const entries = [food(1, 'Once', 400, 30), ...eaten([30, 35], 'Long ago', 400, 30), ...eaten([0], 'Today only', 400, 30)];
    expect(fillWhatsLeft(entries, { calories: 400, proteinG: 30 }, 'snack', TODAY)).toBeNull();
  });

  it('stays quiet when little is left, or nothing familiar fits', () => {
    expect(fillWhatsLeft(history, { calories: 120, proteinG: 40 }, 'snack', TODAY)).toBeNull();
    expect(fillWhatsLeft(eaten([1, 2], 'Pasta bake', 700, 25), { calories: 400, proteinG: 20 }, 'dinner', TODAY)).toBeNull();
  });

  it('uses at most three foods', () => {
    const many = ['A', 'B', 'C', 'D', 'E'].flatMap((name) => eaten([1, 2], name, 100, 10));
    const s = fillWhatsLeft(many, { calories: 500, proteinG: 50 }, 'snack', TODAY)!;
    expect(s.foods.length).toBeLessThanOrEqual(3);
  });
});
