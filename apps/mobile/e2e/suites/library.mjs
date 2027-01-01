// The exercise library: browse by body part, muscle and equipment, search, and add to a day.
import { EX, createBackend, openApp, profileRow } from '../lib/harness.mjs';

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { id: 'mon', day: 'Mon', name: 'Pull', exercises: [EX.row] });
  const app = await openApp({ backend, errors });
  const { page, state } = app;
  // Every "Open <exercise>" row — not the tab's own "Open exercise library" button behind the sheet.
  const listed = () => page.getByLabel(/^Open (?!exercise library$)/).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').slice(5)));
  const radio = (group, name) => page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true });

  await app.tab('Workouts');
  await page.getByLabel('Open exercise library').click();
  await app.settle(400);
  let all = await listed();
  check('the library lists every exercise, A to Z', all.length >= 125 && all.join() === [...all].sort((a, b) => a.localeCompare(b)).join(), String(all.length));

  await radio('Body part', 'Back').click();
  await app.settle(200);
  check('a body part shows its muscles to narrow to', (await radio('Muscle', 'Lower back').count()) === 1 && (await radio('Muscle', 'Lats').count()) === 1);
  await radio('Muscle', 'Lower back').click();
  await app.settle(200);
  let list = await listed();
  check('lower back: the extensions are there', list.includes('Back Extension Machine') && list.includes('45° Back Extension'), JSON.stringify(list));
  check('…main work first, then what also works it', (await page.getByText('Works your lower back most', { exact: true }).count()) === 1 && (await page.getByText('Also works your lower back', { exact: true }).count()) === 1);
  await radio('Equipment', 'Machine').click();
  await app.settle(200);
  list = await listed();
  check('equipment narrows it further', list[0] === 'Back Extension Machine' && !list.includes('45° Back Extension'), JSON.stringify(list));
  await shot(page, 'filtered');

  await radio('Body part', 'All body parts').click();
  await radio('Equipment', 'Any kit').click();
  await page.getByLabel('Search exercises').fill('cable fly');
  await app.settle(300);
  list = await listed();
  check('search finds every cable fly', JSON.stringify(list) === JSON.stringify(['Cable Fly', 'High-to-Low Cable Fly', 'Low-to-High Cable Fly', 'Rear Delt Cable Fly']), JSON.stringify(list));
  await page.getByLabel('Search exercises').fill('');
  await radio('Body part', 'Arms').click();
  await radio('Muscle', 'Triceps').click();
  await app.settle(200);
  list = await listed();
  check('triceps has the overhead and single-arm work', ['Overhead Cable Tricep Extension', 'Single-Arm Cable Pushdown', 'Single-Arm Overhead Dumbbell Extension'].every((n) => list.includes(n)), JSON.stringify(list));

  await page.getByLabel('Open Single-Arm Cable Pushdown').click();
  await app.settle(400);
  check('an exercise opens with the muscles it works', (await page.getByText('Works', { exact: true }).count()) === 1 && (await page.getByRole('radio', { name: 'Triceps 100%' }).count()) === 1);
  check('…how to do it, in words', (await page.getByText(/^Hold a single handle on a high pulley/).count()) === 1);
  check('…and its demo', (await page.getByLabel('Watch Single-Arm Cable Pushdown demo').count()) >= 1);
  await shot(page, 'detail');
  await page.getByLabel('Add to Monday: Pull').click();
  await app.settle(400);
  let mon = (await state()).scheduledWorkouts.find((w) => w.day === 'Mon');
  check('it can be added to a day', mon.exercises.map((e) => e.id).join() === 'barbell-row,single-arm-pushdown' && (await page.getByText("Added to Monday's Pull").count()) === 1);
  check('…and syncs', backend.find('scheduled_workouts', (r) => r.day === 'Mon')?.exercises?.some((e) => e.id === 'single-arm-pushdown'));
  await page.getByLabel('Add to Monday: Pull').click();
  await app.settle(200);
  mon = (await state()).scheduledWorkouts.find((w) => w.day === 'Mon');
  check('never twice', mon.exercises.length === 2 && (await page.getByText("Already in Monday's Pull").count()) === 1);
  await page.getByLabel('Add to Tuesday: rest day').click();
  await app.settle(300);
  const tue = (await state()).scheduledWorkouts.find((w) => w.day === 'Tue');
  check('adding to a rest day makes it a training day', tue?.exercises?.[0]?.id === 'single-arm-pushdown');
  await app.close();
}
