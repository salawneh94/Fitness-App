// Badges: worked out from the logs, shown on Progress, and announced once when newly earned.
import { EX, createBackend, iso, openApp, playWorkout, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow({ weight_kg: 80 }))
    .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Push', exercises: [EX.bench] })
    .seed('workout_logs', Array.from({ length: 9 }, (_, i) => sessionRow(`w${i}`, iso(40 - i * 4), 'Push', { bench: [[70, 8], [70, 8]] })));
  const app = await openApp({ backend, errors });
  const { page } = app;
  const banner = page.getByLabel(/^New badge: /);

  check('badges earned before this phone knew the account aren’t announced', (await banner.count()) === 0);
  await app.tab('Progress');
  await app.settle(500);
  check('…but they’re there, with the day they were earned', (await page.getByLabel(/^Day one: earned /).count()) === 1);
  check('the closest ones show how far there is to go', (await page.getByLabel('Nearly there: Double digits: 9 of 10 workouts').count()) === 1);
  await page.getByLabel('See all badges').scrollIntoViewIfNeeded();
  await shot(page, 'card');

  await page.getByLabel('See all badges').click();
  await app.settle(600);
  check('the full list has every group', (await Promise.all(['Training', 'Consistency', 'Strength', 'Bodyweight', 'Cardio', 'Habits'].map((g) => page.getByText(g, { exact: true }).count()))).every((c) => c >= 1));
  await shot(page, 'all');
  await page.getByLabel(/^Bodyweight bench: 0\.87 of 1 × bodyweight$/).click();
  await app.settle(400);
  check('a badge not earned yet says what it takes, and can’t be shared', (await page.getByText('Bench press your own bodyweight.', { exact: true }).count()) === 1 && (await page.getByText('Share badge', { exact: true }).count()) === 0);
  await page.getByLabel('Close badge', { exact: true }).click();
  await app.settle(400);
  await page.getByLabel('Close badges').click();
  await app.settle(500);

  // ===== Earning two at once: the tenth workout, and a bodyweight bench ===============================
  await app.tab('Workouts');
  await page.getByText('Start workout', { exact: true }).first().click();
  await app.settle(500);
  await playWorkout(app, [[[80, 5]]]);
  await app.settle(600);
  await page.getByText('Save', { exact: true }).last().click();
  await app.settle(900);
  check('a new badge is announced once the workout is saved', (await banner.count()) === 1 && (await page.getByText('3 new badges', { exact: true }).count()) === 1, await banner.getAttribute('aria-label').catch(() => 'none'));
  await shot(page, 'banner');
  const title = (await banner.getAttribute('aria-label')).replace('New badge: ', '');
  await banner.click();
  await app.settle(600);
  check('tapping it opens the badge', (await page.getByLabel(new RegExp(`^Badge: ${title}: earned`)).count()) === 1);
  await shot(page, 'new');
  const download = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.getByText('Share badge', { exact: true }).click();
  const file = await download;
  check('an earned badge can be shared as an image', /^locked-in-[a-z0-9-]+\.png$/.test(file?.suggestedFilename() ?? ''), file?.suggestedFilename());
  await page.getByLabel('Close badge', { exact: true }).click();
  await app.settle(500);
  check('the others wait their turn', (await banner.count()) === 1 && (await banner.getAttribute('aria-label')) !== `New badge: ${title}`);
  await page.getByLabel('Dismiss new badge').click();
  await app.settle(300);
  check('dismissing clears them', (await banner.count()) === 0);
  await page.reload();
  await app.settle(2500);
  check('…for good', (await banner.count()) === 0);

  // ===== A mistake put right ==========================================================================
  await app.tab('Progress');
  await app.settle(500);
  check('they’re on Progress', (await page.getByLabel(/^Bodyweight bench: earned /).count()) === 1);
  await app.tab('Workouts');
  await page.getByLabel('Delete workout log').first().click();
  await app.settle(500);
  await app.tab('Progress');
  await app.settle(500);
  check('deleting the workout takes back what it earned', (await page.getByLabel(/^Bodyweight bench: earned /).count()) === 0);
  await app.close();
}
