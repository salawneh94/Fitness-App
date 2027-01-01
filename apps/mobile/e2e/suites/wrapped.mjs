// Monthly Wrapped: last month told back as a story, offered on Overview early in the month and
// kept on Progress.
import { EX, createBackend, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const NOW = new Date(2026, 11, 3, 9, 0, 0); // Thursday 3 December
const nov = (d) => `2026-11-${String(d).padStart(2, '0')}`;

export default async function ({ check, errors, shot }) {
  const workouts = [
    // October: the "before" for the biggest jump, and last month to compare with.
    sessionRow('o1', '2026-10-06', 'Upper', { bench: [[60, 8], [60, 8]] }),
    sessionRow('o2', '2026-10-13', 'Lower', { squat: [[90, 5], [90, 5]] }),
    sessionRow('o3', '2026-10-20', 'Upper', { bench: [[60, 8], [60, 8]] }),
    // November: three weeks of upper / lower, getting stronger, and a run.
    ...[[2, 62.5], [9, 65], [16, 67.5], [23, 70]].map(([d, kg]) => sessionRow(`u${d}`, nov(d), 'Upper', { bench: [[kg, 8], [kg, 8], [kg, 7]], row: [[60, 10], [60, 10]] }, { feel: d > 10 ? 5 : 4 })),
    ...[3, 10, 17, 24].map((d) => sessionRow(`l${d}`, nov(d), 'Lower', { squat: [[100, 5], [100, 5], [100, 5]], deadlift: [[120, 5]] }, { feel: 4 })),
    sessionRow('r1', nov(5), 'Run', {}, { cardio: [{ activity: 'run', durationMin: 32, distanceKm: 6.1 }], exercise_logs: null }),
  ];
  const food = Array.from({ length: 20 }, (_, i) => ({
    id: `f${i}`, date: nov(i + 1), meal: 'dinner', name: 'Dinner', brand: null, quantity: 1, serving_label: 'plate', calories: 2300, protein_g: i % 3 ? 165 : 120,
    carbs_g: 220, fat_g: 70, micros: null, source: 'manual', barcode: null, logged_at: `${nov(i + 1)}T19:00:00Z`,
  }));
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('workout_logs', workouts)
    .seed('food_entries', food)
    .seed('sleep_entries', Array.from({ length: 14 }, (_, i) => ({ date: nov(i + 1), hours: 7 + (i % 3) * 0.5 })))
    .seed('steps_entries', Array.from({ length: 25 }, (_, i) => ({ date: nov(i + 1), steps: 8000 + i * 150 })))
    .seed('weight_entries', [{ date: nov(1), weight_kg: 85 }, { date: nov(15), weight_kg: 84.2 }, { date: nov(29), weight_kg: 83.6 }]);
  const app = await openApp({ backend, errors, now: NOW });
  const { page } = app;
  await page.clock.install({ time: NOW });
  await page.clock.resume();
  await app.settle(800);

  const teaser = page.getByLabel('Open November Wrapped');
  check('early in the month, Overview says last month’s Wrapped is here', (await teaser.count()) === 1);
  await shot(page, 'teaser');
  await teaser.click();
  await app.settle(1200);

  const slide = async () => ((await page.getByLabel(/^Wrapped slide: /).getAttribute('aria-label')) ?? '').replace('Wrapped slide: ', '');
  const next = async () => {
    await page.getByLabel('Next slide').click();
    await app.settle(1800);
  };
  const seen = [await slide()];
  check('it opens on the intro', seen[0] === 'November Wrapped');
  await shot(page, '1-intro');

  await next();
  seen.push(await slide());
  check('sessions, counted', (await page.getByLabel('9 sessions').count()) === 1);
  await shot(page, '2-sessions');
  await next();
  seen.push(await slide());
  check('the longest streak', (await page.getByLabel('Longest streak 2 days').count()) === 1);
  check('the weeks trained are the ones lit, not just the first few', (await page.getByLabel('Week 1: no sessions').count()) === 1 && (await page.getByLabel('Week 2: trained').count()) === 1 && (await page.getByLabel('Week 6: no sessions').count()) === 1);
  await next();
  seen.push(await slide());
  check('total lifted', (await page.getByLabel(/^[\d.]+ kg lifted$/).count()) === 1);
  await shot(page, '4-volume');
  await next();
  seen.push(await slide());
  check('the muscles that took the work', seen.at(-1) === 'Muscles');
  await shot(page, '5-muscles');
  await next();
  seen.push(await slide());
  check('the biggest jump, from before the month', (await page.getByLabel('Biggest jump: Barbell Bench Press, 60 to 70 kg').count()) === 1);
  await shot(page, '6-strength');
  for (let i = 0; i < 8 && (await page.getByLabel('Next slide').count()); i++) {
    await next();
    seen.push(await slide());
    if (seen.at(-1) === 'Your persona') await shot(page, '7-persona');
  }
  check('then cardio, fuel and recovery, how it felt, the body and a persona',
    ['Cardio', 'Fuel and recovery', 'How it felt', 'Body', 'Your persona', 'Summary'].every((t) => seen.includes(t)), seen.join(' → '));
  check('it ends on a card to share', seen.at(-1) === 'Summary' && (await page.getByLabel('Wrapped card').count()) === 1);
  await shot(page, '8-summary');
  const download = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.getByLabel('Share Wrapped').click();
  const file = await download;
  check('sharing makes an image of the card', file?.suggestedFilename() === 'locked-in-wrapped-2026-11.png', file?.suggestedFilename());

  await page.getByLabel('Previous slide').click();
  await app.settle(400);
  check('…and you can go back', (await slide()) === seen.at(-2));
  await page.getByLabel('Close Wrapped').click();
  await app.settle(500);

  await app.tab('Progress');
  await app.settle(600);
  check('Progress keeps every month worth one', (await page.getByLabel('Watch November 2026 Wrapped').count()) === 1 && (await page.getByLabel('Watch October 2026 Wrapped').count()) === 1);
  await page.getByLabel('Watch October 2026 Wrapped').click();
  await app.settle(800);
  check('…and replays it', (await slide()) === 'October Wrapped');
}
