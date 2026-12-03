// How the app saves itself on the device: upgrading data saved by an older version, and writing
// only what changed instead of the whole history every time.
import { UID, createBackend, iso, openApp, profileRow } from '../lib/harness.mjs';

const NAME = 'fitness-app-storage';
const food = (i) => {
  const date = iso(Math.floor(i / 6));
  return { id: `f${String(i).padStart(5, '0')}`, date, meal: 'lunch', name: `Meal ${i}`, brand: null, quantity: 1, serving_label: 'plate', calories: 400,
    protein_g: 30, carbs_g: 40, fat_g: 12, micros: null, source: 'manual', barcode: null, logged_at: `${date}T12:00:00Z` };
};

/** Record every localStorage write from here on: key and size. */
const watchWrites = (page) => page.evaluate(() => {
  window.__writes = [];
  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    window.__writes.push({ key, bytes: value.length });
    return original.call(this, key, value);
  };
});
const takeWrites = (page) => page.evaluate(() => window.__writes.splice(0).filter((w) => w.key.startsWith('fitness-app-storage')));
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

export default async function ({ check, errors }) {
  // ===== Data saved by the previous version of the app ===============================================
  {
    // The old layout: the whole store as one JSON document, at version 0.
    const legacy = {
      version: 0,
      state: {
        ownerId: UID,
        profile: { name: 'Sam', age: 31, sex: 'male', heightCm: 180, weightKg: 84, goal: 'lose_fat', targetWeightKg: 78, timeframeWeeks: 12, expectations: '',
          activityLevel: 'moderate', preferredDaysPerWeek: 3, unitSystem: 'metric', createdAt: '2026-08-01T00:00:00Z' },
        weightHistory: [{ date: iso(3), weightKg: 84 }], stepsHistory: [{ date: iso(1), steps: 8123 }], sleepHistory: [], waterHistory: [], measurementsHistory: [],
        foodEntries: [{ id: 'old-1', date: iso(1), meal: 'lunch', name: 'Saved before the update', quantity: 1, calories: 500, proteinG: 30, carbsG: 50, fatG: 15, source: 'manual', loggedAt: `${iso(1)}T12:00:00Z` }],
        scheduledWorkouts: [], workoutLogs: [], progressPhotos: [], savedMeals: [], deloads: [], insightSnoozes: {}, recapSeenWeek: '2026-09-28',
      },
    };
    const backend = createBackend().seed('profiles', profileRow());
    backend.offline = true; // nothing can come from the server: whatever shows up was on the device
    const app = await openApp({ backend, errors, plant: { [NAME]: JSON.stringify(legacy) } });
    const { page } = app;
    check('data saved by the old version opens after the update', (await page.getByText('Welcome back, Sam').count()) === 1);
    let s = await app.state();
    check('…all of it', s.foodEntries?.[0]?.name === 'Saved before the update' && s.stepsHistory?.[0]?.steps === 8123 && s.recapSeenWeek === '2026-09-28', JSON.stringify(Object.keys(s)));
    const manifest = await page.evaluate((name) => JSON.parse(localStorage.getItem(name)), NAME);
    check('…and is re-saved in the new layout, at the new version', manifest.format === 'split' && manifest.version === 1 && manifest.fields.foodEntries === 1, JSON.stringify(manifest).slice(0, 200));
    check('…with the old single document gone', !(await page.evaluate((name) => localStorage.getItem(name).includes('Saved before the update'), NAME)));

    await page.getByLabel('Steps', { exact: true }).fill('9000');
    await page.getByText('Save', { exact: true }).first().click();
    await app.settle(300);
    await app.reload();
    await app.settle(800);
    s = await app.state();
    check('changes made after the update survive a restart, alongside the old data', (await page.getByText('Welcome back, Sam').count()) === 1
      && s.stepsHistory.some((x) => x.date === iso(0) && x.steps === 9000) && s.stepsHistory.some((x) => x.steps === 8123) && s.foodEntries.length === 1, JSON.stringify(s.stepsHistory));
    await app.close();
  }

  // ===== A long history ==============================================================================
  {
    const backend = createBackend().seed('profiles', profileRow()).seed('food_entries', Array.from({ length: 2300 }, (_, i) => food(i)));
    const app = await openApp({ backend, errors });
    const { page } = app;
    check('(setup) a year’s worth of meals is on the device', (await app.state()).foodEntries.length === 2300);
    const sizes = await page.evaluate((name) => Object.keys(localStorage).filter((k) => k.startsWith(name)).map((k) => ({ key: k, bytes: localStorage.getItem(k).length })), NAME);
    const total = sizes.reduce((sum, x) => sum + x.bytes, 0);
    const largest = sizes.reduce((a, b) => (b.bytes > a.bytes ? b : a));
    check('no single stored value holds the whole history', largest.bytes < total / 3 && largest.bytes < 300 * 1024, `largest ${largest.key} ${kb(largest.bytes)} of ${kb(total)} total`);

    await app.tab('Nutrition');
    await watchWrites(page);
    await page.getByLabel(/^Add a glass/).click();
    await app.settle(400);
    let writes = await takeWrites(page);
    check('a tap on the water button saves the water, not the meals', writes.length > 0 && !writes.some((w) => w.key.includes('foodEntries')) && writes.reduce((sum, w) => sum + w.bytes, 0) < 2048,
      `${writes.length} writes, ${kb(writes.reduce((sum, w) => sum + w.bytes, 0))}: ${writes.map((w) => w.key.replace(NAME, '')).join(' ')}`);

    await page.getByText('Add food').nth(1).click();
    await app.settle();
    await page.getByPlaceholder(/Search foods/).fill('banana');
    await app.settle(300);
    await page.getByLabel('Choose Banana').click();
    await app.settle(300);
    await takeWrites(page);
    await page.getByText('Add to log').click();
    await app.settle(500);
    writes = await takeWrites(page);
    const foodWrites = writes.filter((w) => w.key.includes('foodEntries'));
    check('logging a meal rewrites one piece of the history, not all of it', foodWrites.length === 1 && foodWrites[0].key === `${NAME}:foodEntries:4`,
      `${writes.map((w) => `${w.key.replace(NAME, '')} ${kb(w.bytes)}`).join(', ')} — history is ${kb(total)}`);

    await app.reload();
    await app.settle(800);
    const s = await app.state();
    check('everything is still there after a restart', s.foodEntries.length === 2301 && new Set(s.foodEntries.map((f) => f.id)).size === 2301 && s.waterHistory[0]?.ml === 250,
      `${s.foodEntries.length} entries`);
    await app.close();
  }
}
