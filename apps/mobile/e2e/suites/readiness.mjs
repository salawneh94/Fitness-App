// The recovery map, and the check-in before a workout: what's ready to train, a score from three
// taps, and a lighter version of the session that doesn't drag the next weights down.
import { EX, createBackend, iso, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });
const sets = (n, kg, reps) => Array.from({ length: n }, () => [kg, reps]);

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Push', exercises: [EX.bench, EX.ohp] })
    .seed('workout_logs', [sessionRow('old', iso(8), 'Push', { ohp: sets(3, 40, 8) }), sessionRow('yesterday', iso(1), 'Chest day', { bench: sets(10, 80, 8) })])
    .seed('sleep_entries', { date: iso(0), hours: 5 });
  const app = await openApp({ backend, errors });
  const { page } = app;
  await app.tab('Workouts');
  await app.settle(600);

  // ===== The map =====================================================================================
  const chest = page.getByLabel(/^Chest: ready /);
  check('the muscle worked hardest yesterday isn’t ready', (await chest.count()) === 1 && !/ready (now|tomorrow)/.test(await chest.getAttribute('aria-label')), await chest.getAttribute('aria-label').catch(() => 'missing'));
  check('…it says when it was worked, and how much', /about 10 sets/.test(await chest.textContent()));
  const ready = await page.getByLabel(/^Ready now: /).getAttribute('aria-label');
  check('what wasn’t trained is ready now', /Quads/.test(ready) && /Lats/.test(ready) && !/Chest/.test(ready), ready);
  check('it’s offered as an estimate', (await page.getByText(/^An estimate from your logged sets/).count()) === 1);
  await chest.scrollIntoViewIfNeeded();
  await shot(page, 'recovery');

  // ===== The check-in ================================================================================
  const radio = (name) => page.getByRole('radio', { name, exact: true });
  check('the check-in stays folded until opened', (await radio('Energy: Low').count()) === 0 && (await page.getByText('Feeling up to it?', { exact: true }).count()) === 1);
  await page.getByLabel('Readiness check').click();
  await app.settle(300);
  await radio('Sleep: Good').click();
  await radio('Soreness: None').click();
  check('no score until all three are answered', (await page.getByLabel(/^Readiness \d+ out of 10$/).count()) === 0);
  await radio('Energy: High').click();
  await app.settle(300);
  const score = async () => Number(((await page.getByLabel(/^Readiness \d+ out of 10$/).getAttribute('aria-label')) ?? '').match(/\d+/)?.[0]);
  const best = await score();
  check('all good is a high score, less the short night and tired chest', best >= 7 && best < 10, String(best));
  check('…and they’re named', (await page.getByText(/Only 5 h of sleep · Chest.* still recovering/).count()) === 1);
  check('a good day offers no lighter version', (await page.getByText('Start the lighter version', { exact: true }).count()) === 0);
  await radio('Energy: Low').click();
  await radio('Soreness: Very sore').click();
  await app.settle(300);
  check('a bad day scores low and offers a lighter session', (await score()) <= 4 && (await page.getByText('Start the lighter version', { exact: true }).count()) === 1);
  check('…and tells soreness from pain', (await page.getByText(/^Sharp pain/).count()) === 1);
  await page.getByText('Start the lighter version', { exact: true }).scrollIntoViewIfNeeded();
  await shot(page, 'check-in');

  // ===== The lighter session =========================================================================
  await page.getByText('Start the lighter version', { exact: true }).click();
  await app.settle(600);
  check('it starts marked lighter, with a set fewer', (await page.getByText('Lighter session · 1 / 2', { exact: true }).count()) === 1 && (await page.getByText('3 sets × 6-10', { exact: true }).count()) === 1);
  check('…and about 10% less weight, filled in', (await page.getByText('Lighter today: 72.5 kg × 8', { exact: true }).count()) === 1 && (await page.getByPlaceholder('kg', { exact: true }).inputValue()) === '72.5');
  await shot(page, 'lighter');
  await page.getByLabel('Log set', { exact: true }).click();
  await page.getByLabel('Skip rest').click();
  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(200);
  await page.getByText('Finish Workout', { exact: true }).click();
  await app.settle(800);
  check('the recap doesn’t call it less than last time', (await page.getByLabel('Versus last time').count()) === 0);
  await page.getByText('Save', { exact: true }).last().click();
  await app.settle(800);
  const row = backend.find('workout_logs', (r) => r.date === iso(0));
  check('the check-in is saved with the workout', row?.readiness?.light === true && row.readiness.energy === 1 && row.readiness.score <= 4, JSON.stringify(row?.readiness));
  check('the check-in is gone once today’s workout is done', (await page.getByLabel('Readiness check').count()) === 0);
  check('the plan still has all its sets', (await app.state()).scheduledWorkouts[0].exercises[0].sets === 4);

  await page.getByText('Start workout', { exact: true }).first().click();
  await app.settle(600);
  check('next time’s weight is worked out from the full session, not the light one', (await page.getByText('Aim for 9 reps at 80 kg', { exact: true }).count()) === 1);
  await app.close();
}
