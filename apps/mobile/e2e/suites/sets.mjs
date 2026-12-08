// Inside a workout: the rest timer as a banner under the exercise, sets marked as warm-up, working
// or drop sets, a superset, and the stretches after.
import { EX, createBackend, iso, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { day: DAY, name: 'Upper', exercises: [EX.bench, EX.row, EX.ohp] })
    .seed('workout_logs', sessionRow('last', iso(7), 'Upper', { bench: [[60, 8], [60, 8], [60, 8]] }));
  const app = await openApp({ backend, errors });
  const { page } = app;
  const kg = page.getByPlaceholder('kg', { exact: true });
  const reps = page.getByPlaceholder('reps', { exact: true });
  const restShown = async () => (await page.getByLabel(/^Rest left: /).count()) === 1;
  const upNext = async () => ((await page.getByLabel('Up next').textContent()) ?? '').trim();

  await app.tab('Workouts');
  await page.getByLabel(`${DAY}: Upper`, { exact: true }).click();
  await app.settle();
  await page.getByText('Start workout', { exact: true }).last().click();
  await app.settle();

  // ===== What's left, and warm-up sets ===================================================================
  check('the sets still to do are shown as slots', (await page.getByLabel('0 of 4 working sets done').count()) === 1 && (await page.getByText('Set 4', { exact: true }).count()) === 1);
  check('the first lift suggests warm-up sets', (await page.getByLabel(/^Log warm-up set /).count()) >= 2);
  check('…and a new set is a working set unless changed', (await page.getByLabel('Working set type').getAttribute('aria-checked')) === 'true');
  await page.getByLabel(/^Log warm-up set /).first().click();
  await app.settle(300);
  check('a tapped warm-up set is logged, marked W', (await page.getByLabel('Warm-up set', { exact: true }).count()) === 1);
  check('…without using up a working set', (await page.getByLabel('0 of 4 working sets done').count()) === 1);
  check('rest is a banner under the exercise, which stays in view', (await restShown()) && (await page.getByLabel('Log set').count()) === 1 && (await page.getByText('Barbell Bench Press', { exact: true }).count()) >= 1);
  check('…a short one after a warm-up', ((await page.getByLabel('Rest length').textContent()) ?? '').trim() === 'Short rest after a warm-up set');
  check('…saying what’s next', (await upNext()) === 'Up next: set 1 of 4 · Barbell Bench Press', await upNext());
  await shot(page, 'warmup-rest');
  await page.getByLabel('Skip rest').click();

  // ===== A working set, then a drop set straight from the rest ======================================
  const working = Number(await kg.inputValue());
  await page.getByLabel('Log set').click();
  await app.settle(300);
  check('after a working set: the planned rest, and set 2 next', /rest planned$/.test(((await page.getByLabel('Rest length').textContent()) ?? '').trim()) && (await upNext()) === 'Up next: set 2 of 4 · Barbell Bench Press', await upNext());
  check('the slot fills in', (await page.getByLabel('1 of 4 working sets done').count()) === 1);
  await shot(page, 'rest-banner');
  await page.getByLabel('Drop set now').click();
  await app.settle(200);
  const drop = Math.round((working * 0.8) / 2.5) * 2.5;
  check('"drop set" ends the rest and sets up a lighter set', !(await restShown()) && (await page.getByLabel('Drop set set type').getAttribute('aria-checked')) === 'true' && Number(await kg.inputValue()) === drop, `${working} → ${await kg.inputValue()}`);
  await reps.fill('12');
  await page.getByLabel('Log set').click();
  await app.settle(300);
  check('it’s logged as a drop set, not a working set', (await page.getByLabel('Drop set', { exact: true }).count()) === 1 && (await page.getByLabel('1 of 4 working sets done').count()) === 1);
  await page.getByLabel('Skip rest').click();

  // ===== Superset ==================================================================================
  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(300);
  await page.getByLabel('Superset Barbell Row').click();
  await app.settle(300);
  await page.getByLabel('Pair with Overhead Press').click();
  await app.settle(300);
  check('a superset is marked, with what comes after', (await page.getByText('Superset 1 of 2 · then Overhead Press, no rest').count()) === 1);
  await kg.fill('50');
  await reps.fill('10');
  await page.getByLabel('Log set').click();
  await app.settle(300);
  check('the first of the pair goes straight to the second, no rest', !(await restShown()) && (await page.getByText('Overhead Press', { exact: true }).count()) >= 1 && (await page.getByText(/^Superset 2 of 2/).count()) === 1);
  await kg.fill('30');
  await reps.fill('8');
  await page.getByLabel('Log set').click();
  await app.settle(300);
  check('after the second, rest — and back to the first', (await restShown()) && (await page.getByText(/^Superset 1 of 2/).count()) === 1 && (await upNext()) === 'Up next: set 2 of 4 · Barbell Row', await upNext());
  check('…with the first exercise’s own numbers back in the boxes', (await kg.inputValue()) === '50' && (await reps.inputValue()) === '10', `${await kg.inputValue()} × ${await reps.inputValue()}`);
  await shot(page, 'superset');
  await page.getByLabel('Skip rest').click();
  check('after a pair, "next" is the finish: both are done together', (await page.getByText('Finish Workout', { exact: true }).count()) === 1);
  await page.getByText('Finish Workout', { exact: true }).click();
  await app.settle(800);

  // ===== The recap and the stretches ================================================================
  const text = await page.locator('body').innerText();
  check('warm-ups don’t count among the sets', /\b4\nsets logged/.test(text), text.slice(text.indexOf('minute'), text.indexOf('minute') + 60));
  const cool = page.getByLabel(/^Cool down, about \d+ min of stretching$/);
  check('a cool-down is offered', (await cool.count()) === 1);
  await cool.click();
  await app.settle(400);
  check('it’s static stretches, held', (await page.getByText(/^Cool-down 1 \/ \d$/).count()) === 1 && (await page.getByText('Static stretch', { exact: true }).count()) === 1 && (await page.getByLabel(/^Cool-down time left/).count()) === 1);
  check('…each side in turn', (await page.getByText('First side', { exact: true }).count()) + (await page.getByText('Child’s pose', { exact: true }).count()) >= 1);
  await shot(page, 'stretch');
  for (let i = 0; i < 10; i++) {
    const done = page.getByText('Done', { exact: true });
    if (await done.count()) { await done.last().click(); break; }
    await page.getByText(/^(Skip ahead|Next move)$/).last().click();
    await app.settle(150);
  }
  await app.settle(400);
  check('finishing it marks the cool-down done', (await page.getByLabel('Cool-down done').count()) === 1);

  await page.getByText('Save', { exact: true }).last().click();
  await app.settle(800);
  const row = backend.find('workout_logs', (r) => r.date === iso(0));
  const bench = row?.exercise_logs?.find((e) => e.exerciseId === 'bench-press');
  check('the kinds are saved with the sets', JSON.stringify(bench?.sets.map((x) => x.kind ?? 'working')) === '["warmup","working","drop"]', JSON.stringify(bench?.sets));
  check('…and the superset with both exercises', row?.exercise_logs?.find((e) => e.exerciseId === 'barbell-row')?.supersetWith === 'ohp' && row?.exercise_logs?.find((e) => e.exerciseId === 'ohp')?.supersetWith === 'barbell-row');
}
