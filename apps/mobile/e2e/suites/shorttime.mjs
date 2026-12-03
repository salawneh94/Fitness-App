// Short on time: today's workout cut to the minutes there are, for today only; and warm-up sets before the main lifts.
import { EX, createBackend, iso, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });
const LATERAL = { id: 'lateral-raise', name: 'Dumbbell Lateral Raise', category: 'shoulders', equipment: 'Dumbbells', sets: 3, reps: '12-15' };
const PUSHDOWN = { id: 'tricep-pushdown', name: 'Tricep Pushdown', category: 'arms', equipment: 'Cable Machine', sets: 3, reps: '10-15' };

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Push', exercises: [EX.bench, EX.ohp, LATERAL, PUSHDOWN] })
    .seed('workout_logs', sessionRow('last', iso(7), 'Push', { bench: [[50, 12], [50, 12], [50, 12]] }));
  const app = await openApp({ backend, errors });
  const { page, state } = app;
  const body = () => page.locator('body').innerText();

  await app.tab('Workouts');
  check('today says how long it takes', (await body()).includes('About 33 min'));
  await page.getByText('· Short on time?').click();
  await page.getByRole('radio', { name: '15 min', exact: true }).click();
  await app.settle(200);
  const changes = await page.getByLabel('Changes for 15 minutes').innerText();
  check('picking the minutes shows what gets cut, accessories first', changes.includes('Skip Tricep Pushdown') && changes.includes('Skip Dumbbell Lateral Raise')
    && changes.includes('Overhead Press: 4 → 3 sets') && !changes.includes('Skip Barbell Bench Press'), changes);
  check('…and that the plan stays as it is', changes.includes('2 exercises · about') && changes.includes('Your plan stays as it is.'));
  check('no option longer than the workout itself', (await page.getByRole('radio', { name: '45 min', exact: true }).count()) === 0);
  await shot(page, 'options');

  await page.getByText('Start the 15-min version').click();
  await app.settle();
  check('the workout starts on the short version', (await page.getByText('Exercise 1 / 2').count()) === 1);
  // Last time 50 kg × 12 on 6–10 → 55 kg × 6: up from the bar, about half, about 70%.
  const warm = page.getByLabel(/^Warm up:/);
  check('the first main lift opens with warm-up sets up to the working weight', (await warm.getAttribute('aria-label')) === 'Warm up: 20 kg × 10, 27.5 kg × 5, 37.5 kg × 3', await warm.getAttribute('aria-label'));
  await shot(page, 'warmup');
  await page.getByLabel('Log set').click();
  await app.settle(200);
  await page.getByLabel('Skip rest').click();
  check('warm-ups step aside once the working sets start', (await warm.count()) === 0);
  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(200);
  check('…with the trimmed sets', (await page.getByText('3 sets × 6-10').count()) === 1);
  check('an exercise with no history has no warm-ups to suggest', (await page.getByLabel(/^Warm up:/).count()) === 0);
  await page.getByLabel('Exit workout').click();
  await app.settle(300);

  const plan = (await state()).scheduledWorkouts.find((w) => w.day === DAY);
  check('the plan itself is untouched', plan.exercises.map((e) => `${e.id}×${e.sets}`).join() === 'bench-press×4,ohp×4,lateral-raise×3,tricep-pushdown×3');
  await app.close();
}
