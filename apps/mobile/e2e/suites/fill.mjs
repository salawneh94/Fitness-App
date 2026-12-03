// Fill what's left: in the afternoon, familiar foods that close the gap to today's targets, logged in one tap.
import { createBackend, datesFrom, openApp, profileRow } from '../lib/harness.mjs';

// 6 p.m., so the meal that fits the hour is dinner.
const NOW = new Date(2026, 11, 3, 18, 0, 0);
const d = datesFrom(NOW);
let n = 0;
const food = (back, meal, name, kcal, protein) => ({ id: `f${++n}`, date: d.iso(back), meal, name, brand: null, quantity: 1, serving_label: 'serving', calories: kcal,
  protein_g: protein, carbs_g: 30, fat_g: 10, micros: null, source: 'manual', barcode: null, logged_at: `${d.iso(back)}T12:00:${String(n).padStart(2, '0')}Z` });
const FAMILIAR = ['Chicken wrap', 'Greek yogurt', 'Protein shake', 'Rice bowl'];

const seed = () => createBackend().seed('profiles', profileRow()).seed('food_entries', [
  ...[1, 3, 5].map((b) => food(b, 'dinner', 'Chicken wrap', 450, 35)),
  ...[1, 2, 4, 6].map((b) => food(b, 'snack', 'Greek yogurt', 120, 15)),
  ...[2, 5].map((b) => food(b, 'snack', 'Protein shake', 160, 30)),
  ...[2, 4, 6].map((b) => food(b, 'dinner', 'Rice bowl', 650, 30)),
  food(3, 'dinner', 'Pizza', 900, 35), // once: not a habit
  // Today so far: a big breakfast and lunch.
  food(0, 'breakfast', 'Eggs on toast', 550, 30),
  food(0, 'lunch', 'Burrito', 700, 30),
]);

export default async function ({ check, errors, shot }) {
  const backend = seed();
  const app = await openApp({ backend, errors, now: NOW });
  const { page, state } = app;
  const todays = async () => (await state()).foodEntries.filter((f) => f.date === d.iso(0));

  await app.tab('Nutrition');
  const card = page.getByLabel(/^Fill what's left:/);
  check('in the evening, Nutrition offers to fill what’s left', (await card.count()) === 1);
  const label = (await card.getAttribute('aria-label')) ?? '';
  const [, left, proteinLeft] = label.match(/(\d+) kcal and (\d+) g protein left/) ?? [];
  const [, names, adds] = label.match(/protein left\. (.+) would add (\d+) kcal/) ?? [];
  const picked = (names ?? '').split(', ');
  check('…saying how much is left', Number(left) > 150 && Number(proteinLeft) > 0, label);
  check('…from foods eaten on more than one day', picked.length > 0 && picked.every((p) => FAMILIAR.includes(p)), names);
  check('…without going over', Number(adds) <= Number(left) * 1.1 && Number(adds) >= Number(left) * 0.6, `${adds} of ${left}`);
  await shot(page, 'card');

  await page.getByLabel('Log these to dinner').click();
  await app.settle(500);
  const t = await todays();
  const added = t.filter((f) => f.meal === 'dinner');
  check('one tap logs them all to dinner', added.length === picked.length && added.map((f) => f.name).sort().join() === [...picked].sort().join(), JSON.stringify(added.map((f) => f.name)));
  check('…and synced', backend.rows('food_entries').filter((r) => r.date === d.iso(0) && r.meal === 'dinner').length === picked.length);
  check('…then the card steps aside: the gap is filled', (await card.count()) === 0);
  await page.getByLabel(/^Undo: Logged \d foods? to dinner/).click();
  await app.settle(800);
  check('undo takes them back off', (await todays()).filter((f) => f.meal === 'dinner').length === 0 && backend.rows('food_entries').filter((r) => r.date === d.iso(0) && r.meal === 'dinner').length === 0);
  check('…and the suggestion returns', (await card.count()) === 1);
  await page.getByLabel('Not now').click();
  check('"Not now" puts it away', (await card.count()) === 0);
  await page.getByLabel('Previous day').click();
  await app.settle(300);
  check('past days don’t get it', (await card.count()) === 0);
  await app.close();

  // In the morning the day's meals are still to come, so there is nothing to fill yet.
  const morning = await openApp({ backend: seed(), errors, now: new Date(2026, 11, 3, 9, 0, 0) });
  await morning.tab('Nutrition');
  check('not in the morning', (await morning.page.getByLabel(/^Fill what's left:/).count()) === 0);
  await morning.close();
}
