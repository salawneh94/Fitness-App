// The Overview's next step: one thing to do now, and the button that does it, through a day.
import { EX, createBackend, datesFrom, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

// A Thursday. Each scenario pins its own hour.
const at = (hour) => new Date(2026, 11, 3, hour, 0, 0);
const d = datesFrom(at(12));
let n = 0;
const food = (meal, kcal = 500, protein = 30) => ({ id: `f${++n}`, date: d.iso(0), meal, name: `Food ${n}`, brand: null, quantity: 1, serving_label: 'serving', calories: kcal,
  protein_g: protein, carbs_g: 30, fat_g: 10, micros: null, source: 'manual', barcode: null, logged_at: `${d.iso(0)}T06:00:${String(n).padStart(2, '0')}Z` });
const base = () => createBackend()
  .seed('profiles', profileRow())
  .seed('scheduled_workouts', { id: 'thu', day: 'Thu', name: 'Push', exercises: [EX.bench, EX.ohp] })
  .seed('weight_entries', [{ date: d.iso(1), weight_kg: 84 }, { date: d.iso(3), weight_kg: 84.2 }]);
const card = (page) => page.getByLabel(/^Next step:/);

export default async function ({ check, errors, shot }) {
  // ===== 8 a.m.: weigh in, then breakfast ===========================================================
  {
    const backend = base();
    const app = await openApp({ backend, errors, now: at(8) });
    const { page, state } = app;
    check('the morning starts with the weigh-in, for someone who weighs in regularly', (await card(page).getAttribute('aria-label')) === 'Next step: morning weigh-in');
    await shot(page, 'weigh-in');
    await page.getByLabel("Today's weight").fill('83.6');
    await page.getByLabel('Save weigh-in').click();
    await app.settle(500);
    check('…saved from the card', (await state()).weightHistory.some((w) => w.date === d.iso(0) && w.weightKg === 83.6) && backend.find('weight_entries', (r) => r.date === d.iso(0))?.weight_kg === 83.6);
    check('then breakfast is next', (await card(page).getAttribute('aria-label')) === 'Next step: log breakfast');
    await page.getByText('Add breakfast', { exact: true }).click();
    await app.settle();
    check('…and its button opens the food sheet on breakfast', (await page.getByText('Add to breakfast', { exact: true }).count()) === 1);
    await app.close();
  }

  // ===== 1 p.m., meals logged: today's workout =======================================================
  {
    const backend = base().seed('food_entries', [food('breakfast'), food('lunch')]);
    const app = await openApp({ backend, errors, now: at(13) });
    const { page } = app;
    const label = await card(page).getAttribute('aria-label');
    check('with the meals in, the workout is next', label === 'Next step: Push workout', label);
    check('…saying how big and how long', (await card(page).innerText()).includes('Push is on for today · 2 exercises, about'));
    await shot(page, 'workout');
    await page.getByText('Go', { exact: true }).click();
    await app.settle(500);
    check('"Go" opens the Workouts tab', (await page.getByText('TODAY TRAINS').count()) >= 1);
    await app.close();
  }

  // ===== 2 p.m., trained, little water: water ========================================================
  {
    const backend = base()
      .seed('food_entries', [food('breakfast'), food('lunch')])
      .seed('workout_logs', sessionRow('s1', d.iso(0), 'Push', { bench: [[60, 8]] }))
      .seed('water_entries', { date: d.iso(0), ml: 250 });
    const app = await openApp({ backend, errors, now: at(14) });
    const { page, state } = app;
    check('behind on water after training: water is next', /^Next step: water, .+ behind$/.test((await card(page).getAttribute('aria-label')) ?? ''), await card(page).getAttribute('aria-label'));
    await page.getByText('+250 ml', { exact: true }).first().click();
    await app.settle(400);
    check('…and one tap adds a glass', (await state()).waterHistory.find((w) => w.date === d.iso(0))?.ml === 500);
    await app.close();
  }

  // ===== 7 p.m., all eaten, protein short: protein =================================================
  {
    const backend = base()
      .seed('food_entries', [food('breakfast', 500, 20), food('lunch', 600, 20), food('dinner', 700, 25)])
      .seed('workout_logs', sessionRow('s1', d.iso(0), 'Push', { bench: [[60, 8]] }))
      .seed('water_entries', { date: d.iso(0), ml: 3500 });
    const app = await openApp({ backend, errors, now: at(19) });
    const { page } = app;
    check('in the evening, protein still to go', /^Next step: \d+ g protein to go$/.test((await card(page).getAttribute('aria-label')) ?? ''), await card(page).getAttribute('aria-label'));
    await page.getByText('See what fits', { exact: true }).click();
    await app.settle(500);
    check('…pointing to Nutrition, where what’s left gets filled', (await page.getByText('Search, scan or re-log a meal — and keep track of your water.').count()) === 1);
    await app.close();
  }

  // ===== Nothing left to do ==========================================================================
  {
    const backend = createBackend()
      .seed('profiles', profileRow())
      .seed('food_entries', [food('breakfast', 900, 80), food('lunch', 900, 80), food('dinner', 700, 60)])
      .seed('water_entries', { date: d.iso(0), ml: 3500 });
    const app = await openApp({ backend, errors, now: at(19) });
    check('a day on track says so', (await card(app.page).getAttribute('aria-label')) === "Next step: none, you're on track today");
    await shot(app.page, 'on-track');
    await app.close();
  }
}
