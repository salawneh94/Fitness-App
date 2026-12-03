// The usual meal: spotting a breakfast someone keeps having, and logging it in one tap.
import { createBackend, datesFrom, openApp, profileRow } from '../lib/harness.mjs';

// 8 a.m., so the meal that fits the hour is breakfast.
const NOW = new Date(2026, 11, 3, 8, 0, 0);
const d = datesFrom(NOW);
let n = 0;
const food = (back, meal, name, kcal) => ({ id: `f${++n}`, date: d.iso(back), meal, name, brand: null, quantity: 1, serving_label: 'serving', calories: kcal,
  protein_g: 10, carbs_g: 30, fat_g: 5, micros: null, source: 'manual', barcode: null, logged_at: `${d.iso(back)}T07:00:${String(n).padStart(2, '0')}Z` });

export default async function ({ check, errors, shot }) {
  const backend = createBackend().seed('profiles', profileRow()).seed('food_entries', [
    // Oats and a flat white most mornings; a banana once.
    ...[1, 2, 3, 4, 5, 6].flatMap((b) => [food(b, 'breakfast', 'Oats', 300), food(b, 'breakfast', 'Flat white', 120), ...(b === 3 ? [food(b, 'breakfast', 'Banana', 105)] : [])]),
    // Lunch varies too much to call.
    food(1, 'lunch', 'Chicken wrap', 520), food(2, 'lunch', 'Sushi', 600), food(3, 'lunch', 'Salad', 400),
  ]);
  const app = await openApp({ backend, errors, now: NOW });
  const { page, state } = app;
  const todays = async () => (await state()).foodEntries.filter((f) => f.date === d.iso(0));

  // --- Overview -------------------------------------------------------------------------------------
  check('Overview offers the usual breakfast at breakfast time', (await page.getByText('Oats, Flat white', { exact: true }).count()) === 1
    && (await page.getByText('Your usual breakfast · 6 of your last 6').count()) === 1);
  check('…without the occasional banana', (await page.getByText(/Banana/).count()) === 0);
  await shot(page, 'overview');
  await page.getByLabel('Log your usual breakfast').click();
  await app.settle(500);
  let t = await todays();
  check('one tap logs every food of it, to breakfast, today', t.length === 2 && t.every((f) => f.meal === 'breakfast') && t.map((f) => f.name).sort().join() === 'Flat white,Oats');
  check('…and synced', backend.rows('food_entries').filter((r) => r.date === d.iso(0)).length === 2);
  check('…then the suggestion steps aside', (await page.getByLabel('Log your usual breakfast').count()) === 0);
  await page.getByLabel('Undo: Logged your usual breakfast').click();
  await app.settle(800);
  check('undo takes both back off, here and on the server', (await todays()).length === 0 && backend.rows('food_entries').filter((r) => r.date === d.iso(0)).length === 0);
  check('…and the suggestion returns', (await page.getByLabel('Log your usual breakfast').count()) === 1);

  // --- Nutrition --------------------------------------------------------------------------------------
  await app.tab('Nutrition');
  // Tabs stay mounted, so Overview's row is still in the page: two in all.
  check('on Nutrition it sits in the empty breakfast card', (await page.getByLabel('Log your usual breakfast').count()) === 2);
  check('no suggestion where there is no habit', (await page.getByLabel('Log your usual lunch').count()) === 0);
  await page.getByText('Add food').first().click();
  await app.settle();
  check('the add-food sheet offers it first', (await page.getByText('Your usual breakfast', { exact: true }).count()) === 1);
  await page.getByText('Your usual breakfast', { exact: true }).click();
  await app.settle(500);
  t = await todays();
  check('…and logs it from there too', t.length === 2);
  check('once breakfast has something in it, it isn’t suggested again', (await page.getByLabel('Log your usual breakfast').count()) === 0);
  await shot(page, 'nutrition');

  // --- A past day -------------------------------------------------------------------------------------
  // Yesterday's breakfast is logged; a day with an empty breakfast gets the suggestion from the days before it.
  await page.getByLabel('Previous day').click();
  await app.settle(300);
  check('a day that already has breakfast doesn’t get it', (await page.getByLabel('Log your usual breakfast').count()) === 0);
  await app.close();
}
