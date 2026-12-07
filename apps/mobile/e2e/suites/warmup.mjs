// The warm-up before a workout: offered on the first exercise, built for the session's muscles,
// guided move by move, and out of the way once lifting starts.
import { EX, createBackend, openApp, profileRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { day: DAY, name: 'Legs', exercises: [EX.squat, EX.deadlift] });
  const app = await openApp({ backend, errors });
  const { page } = app;

  await app.tab('Workouts');
  await page.getByLabel(`${DAY}: Legs`, { exact: true }).click();
  await app.settle();
  await page.getByText('Start workout', { exact: true }).last().click();
  await app.settle();

  const offer = page.getByLabel(/^Warm up first, about \d+ min$/);
  check('the first exercise offers a warm-up', (await offer.count()) === 1);
  check('…saying why: the heavy first lift', (await page.getByText('You start with Barbell Back Squat. Warm muscles and joints take heavy weight better.').count()) === 1);
  await shot(page, 'offer');

  // Out and back: closing the warm-up leaves the offer where it was.
  await offer.click();
  await app.settle(400);
  check('it opens on easy cardio', (await page.getByText('Warm-up 1 / 5').count()) === 1 && (await page.getByText('Easy cardio', { exact: true }).count()) === 1);
  check('…on a two-minute countdown', /^Warm-up time left: (2:00|1:59|1:58)$/.test((await page.getByLabel(/^Warm-up time left/).getAttribute('aria-label')) ?? ''));
  await page.getByLabel('Skip warm-up').click();
  await app.settle(400);
  check('skipping out goes back to the workout, still on offer', (await offer.count()) === 1);

  await offer.click();
  await app.settle(400);
  await page.getByText('Skip ahead', { exact: true }).click();
  await app.settle(200);
  const moveName = await page.locator('text=/^Mobility$/').count();
  check('then mobility moves, counted in reps', moveName === 1 && /^\d+ (reps|each side)$/.test(((await page.getByLabel('Warm-up reps').textContent()) ?? '').trim()));
  const names = [];
  for (let i = 2; i <= 5; i++) {
    names.push(((await page.locator('.text-3xl').last().textContent()) ?? '').trim());
    if (i === 3) await shot(page, 'move');
    await page.getByText(i === 5 ? 'Start workout' : 'Next move', { exact: true }).last().click();
    await app.settle(200);
  }
  const upper = ['Arm circles', 'Cross-body arm swings', 'Scapular push-ups', 'Wall slides', 'Wrist circles'];
  check('a leg day’s moves are for the legs and hips', names.length === 4 && names.every((n) => !upper.includes(n)), names.join(', '));
  check('finishing goes into the workout', (await page.getByText('Barbell Back Squat', { exact: true }).count()) >= 1 && (await page.getByText(/^Warm-up \d/).count()) === 0);
  check('…with the offer gone', (await offer.count()) === 0);
  check('…and the workout clock starting from zero', /^0:0\d$/.test(((await page.getByText(/^\d+:\d\d$/).first().textContent()) ?? '').trim()));
}
