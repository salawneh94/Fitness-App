// The Workouts tab's schedule: each day's exercises with their own sets, reps and rest; swapping or
// adding by muscle; what each day trains; and what to lift next given the last session.
import { EX, createBackend, iso, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Push', exercises: [EX.bench, EX.ohp] })
    // Last week's bench: 50 kg for 12, 12, 12 — two reps past the plan's 6–10.
    .seed('workout_logs', sessionRow('last', iso(7), 'Push', { bench: [[50, 12], [50, 12], [50, 12]] }));
  const app = await openApp({ backend, errors });
  const { page, state } = app;
  const plan = async () => (await state()).scheduledWorkouts.find((w) => w.day === DAY);
  const onServer = () => backend.find('scheduled_workouts', (r) => r.day === DAY);
  const body = () => page.locator('body').innerText();

  await app.tab('Workouts');
  let text = await body();
  check('the tab leads with today’s workout and what it trains', /TODAY\nPush\n2 exercises · 8 sets/.test(text) && /TODAY TRAINS\nFront\nBack\nShoulders\n38%/.test(text), JSON.stringify(text.slice(text.indexOf('TODAY\n'), text.indexOf('TODAY\n') + 200)));
  check('each day in the week shows its main muscles', (await page.getByLabel(`${DAY}: Push`, { exact: true }).innerText()).includes('Shoulders · Chest'));

  await page.getByLabel(`${DAY}: Push`, { exact: true }).click();
  await app.settle(400);
  text = await body();
  // Bench 4 sets (chest ½, shoulders ¼, triceps ¼) + OHP 4 sets (shoulders ½, triceps ¼, upper back ¼).
  check('the day shows its muscle split, adding to 100%', /THIS WORKOUT TRAINS\nFront\nBack\nShoulders\n38%\nChest\n25%\nTriceps\n25%\nUpper back\n12%/.test(text),
    text.slice(text.indexOf('THIS WORKOUT TRAINS'), text.indexOf('THIS WORKOUT TRAINS') + 120));
  check('each exercise shows its sets, reps and rest', text.includes('4 sets × 6-10 · rest 2 min'));
  check('last session decides the next: 50 kg × 12 on a 6–10 lift → 55 kg × 6', text.includes('Last time: 50 kg × 12, 12, 12') && text.includes('Next: 55 kg × 6')
    && text.includes('2 reps past the top of the range, so a bigger jump.'));
  await shot(page, 'day');
  // The body map: tapping a muscle shows just that one.
  // Scoped to the day sheet's map: the tab's "Today" map is still in the page behind it.
  const lit = () => page.locator('[aria-label^="This workout trains:"] path[fill="#22d3ee"]').count();
  const chestChip = page.getByRole('radio', { name: 'Chest 25%' }).last();
  const allLit = await lit();
  await chestChip.click();
  await app.settle(200);
  const chestOnly = await lit();
  check('the body lights every trained muscle, and tapping one shows just it', allLit > chestOnly && chestOnly === 2 && (await chestChip.getAttribute('aria-checked')) === 'true',
    `lit paths: all ${allLit}, chest only ${chestOnly}`);
  await shot(page, 'day-chest');
  await chestChip.click();
  await app.settle(200);
  check('…and tapping it again shows them all', (await lit()) === allLit);

  // --- Sets, reps, rest ---------------------------------------------------------------------------
  await page.getByLabel('Edit sets, reps and rest for Barbell Bench Press').click();
  await page.getByLabel('Fewer sets').click();
  await page.getByLabel('More reps up to').click();
  await page.getByLabel('More reps up to').click();
  await page.getByRole('radio', { name: '1:30' }).click();
  await app.settle(600);
  const bench = (await plan()).exercises.find((e) => e.id === 'bench-press');
  check('sets, rep range and rest are saved on the exercise', bench.sets === 3 && bench.reps === '6-12' && bench.restSec === 90, JSON.stringify({ sets: bench.sets, reps: bench.reps, rest: bench.restSec }));
  check('…and synced', onServer()?.exercises?.find((e) => e.id === 'bench-press')?.restSec === 90);
  check('a wider range moves the suggestion: 12 is now the top, so one step', (await body()).includes('Next: 52.5 kg × 6') && (await body()).includes('You hit the top of the range on every set.'));
  text = await body();
  check('…and the split follows the new set count', /THIS WORKOUT TRAINS\nFront\nBack\nShoulders\n39%\nTriceps\n25%\nChest\n22%\nUpper back\n14%/.test(text), JSON.stringify(text.slice(text.indexOf('THIS WORKOUT TRAINS'), text.indexOf('THIS WORKOUT TRAINS') + 110)));
  await shot(page, 'edit');

  // --- Swap from the schedule, by muscle -----------------------------------------------------------
  await page.getByLabel('Swap Overhead Press').click();
  await app.settle(300);
  text = await body();
  check('swapping opens on the exercise’s main muscle', text.includes('WORKS YOUR SHOULDERS MOST') && (await page.getByLabel('Choose Arnold Press').count()) === 1);
  await page.getByRole('radio', { name: 'Upper back', exact: true }).click();
  await app.settle(200);
  text = await body();
  check('another muscle is one tap away', text.includes('WORKS YOUR UPPER BACK MOST') && (await page.getByLabel('Choose Barbell Row').count()) === 1 && (await page.getByLabel('Choose Arnold Press').count()) === 0);
  await page.getByRole('radio', { name: 'Shoulders', exact: true }).click();
  await page.getByLabel('Watch Arnold Press demo').click();
  await app.settle(300);
  // The in-app player is a native WebView with no web build, so here the check is that the demo opens.
  check('every option has its demo', (await page.getByText(/^(More videos on YouTube|Search YouTube)$/).count()) === 1,
    JSON.stringify((await body()).slice((await body()).indexOf('Arnold Press'), (await body()).indexOf('Arnold Press') + 200)));
  await page.getByLabel('Close').last().click();
  await page.getByLabel('Choose Arnold Press').click();
  await page.getByText('Swap it in', { exact: true }).click();
  await app.settle(600);
  let ids = (await plan()).exercises.map((e) => e.id).join(',');
  check('the swap lands in the same slot', ids === 'bench-press,arnold-press', ids);
  const arnold = (await plan()).exercises.find((e) => e.id === 'arnold-press');
  check('…keeping the slot’s sets', arnold.sets === 4);

  // --- Add, reorder, remove -----------------------------------------------------------------------
  await page.getByText('Add exercise', { exact: true }).click();
  await app.settle(300);
  await page.getByRole('radio', { name: 'Triceps', exact: true }).click();
  check('adding filters by muscle too, leaving out what’s already in the day', (await page.getByLabel('Choose Tricep Pushdown').count()) === 1 && (await page.getByLabel('Choose Barbell Bench Press').count()) === 0);
  await page.getByLabel('Choose Tricep Pushdown').click();
  await page.getByText('Add to workout', { exact: true }).click();
  await app.settle(500);
  await page.getByLabel('Move Tricep Pushdown up').click();
  await app.settle(400);
  ids = (await plan()).exercises.map((e) => e.id).join(',');
  check('added, then moved up one', ids === 'bench-press,tricep-pushdown,arnold-press', ids);
  await page.getByLabel('Remove Tricep Pushdown').click();
  await app.settle(400);
  check('removed', (await plan()).exercises.map((e) => e.id).join(',') === 'bench-press,arnold-press');

  // --- Rename -------------------------------------------------------------------------------------
  await page.getByLabel('Rename Push').click();
  await page.getByLabel('Workout name').fill('Push (heavy)');
  await page.getByLabel('Save name').click();
  await app.settle(400);
  check('the day can be renamed', (await plan()).name === 'Push (heavy)' && onServer()?.name === 'Push (heavy)');

  // --- The workout uses it all --------------------------------------------------------------------
  await page.getByText('Start workout', { exact: true }).last().click();
  await app.settle();
  check('the workout opens on the planned weight', (await page.getByText('Try 52.5 kg × 6').count()) === 1);
  check('…and the plan’s sets and rep range', (await page.getByText('3 sets × 6-12').count()) === 1);
  await page.getByLabel('Log set').click();
  await app.settle(200);
  check('rest runs for the exercise’s own time', (await page.getByText('1:30', { exact: true }).count()) + (await page.getByText('1:29', { exact: true }).count()) >= 1);
  const restLength = async () => (await page.getByLabel('Rest length').textContent())?.trim();
  const restLeft = async () => (await page.getByLabel(/^Rest left: /).getAttribute('aria-label'))?.replace('Rest left: ', '');
  check('…and says how long that is', (await restLength()) === '1:30 rest planned', await restLength());
  await page.getByLabel('Pause timer').click(); // hold the clock still while it's adjusted
  const before = await restLeft();
  await page.getByLabel('15 seconds more rest').click();
  await page.getByLabel('15 seconds more rest').click();
  const secs = (clock) => Number(clock.split(':')[0]) * 60 + Number(clock.split(':')[1]);
  check('each +15s adds a quarter minute to the clock', secs(await restLeft()) - secs(before) === 30, `${before} → ${await restLeft()}`);
  check('…and the length says what was added', (await restLength()) === '2:00 rest · +30s on the planned 1:30', await restLength());
  await page.getByLabel('15 seconds less rest').click();
  check('−15s takes it back off', secs(await restLeft()) - secs(before) === 15 && (await restLength()) === '1:45 rest · +15s on the planned 1:30', await restLength());
  await shot(page, 'rest');
  await page.getByLabel('Resume timer').click();
  await page.getByLabel('Skip rest').click();
  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(200);
  await page.getByPlaceholder('kg', { exact: true }).fill('16');
  await page.getByPlaceholder('reps', { exact: true }).fill('10');
  await page.getByLabel('Log set').click();
  check('the next exercise rests for its own default (2 min for 8–12)', (await page.getByText(/^(2:00|1:59)$/).count()) === 1);
  await page.getByLabel('Skip rest').click();
  await page.getByText('Finish Workout', { exact: true }).click();
  await app.settle(400);
  text = await body();
  // One bench set (chest ½, shoulders ¼, triceps ¼) + one Arnold press (shoulders ⅔, triceps ⅓), over 2 sets.
  check('the finish screen shows what was actually worked', /WORKED\nFront\nBack\nShoulders 46%  ·  Triceps 29%  ·  Chest 25%/.test(text), JSON.stringify(text.slice(text.indexOf('WORKED'), text.indexOf('WORKED') + 120)));
  await shot(page, 'finish');
  await app.close();

  // ===== A rest day can become a training day ==========================================================
  {
    const app2 = await openApp({ backend: createBackend().seed('profiles', profileRow()), errors });
    const p = app2.page;
    await app2.tab('Workouts');
    await p.getByLabel(`${DAY}: Rest day`).click();
    await app2.settle(300);
    check('a rest day says so, with a way to add', (await p.getByText('Rest day', { exact: true }).count()) >= 1 && (await p.getByText('Add exercise', { exact: true }).count()) === 1);
    await p.getByText('Add exercise', { exact: true }).click();
    await p.getByRole('radio', { name: 'Quads', exact: true }).click();
    await p.getByLabel('Choose Leg Press').click();
    await p.getByText('Add to workout', { exact: true }).click();
    await app2.settle(500);
    const s = (await app2.state()).scheduledWorkouts.find((w) => w.day === DAY);
    check('adding an exercise creates the workout for that day', s?.name === 'Workout' && s.exercises.map((e) => e.id).join() === 'leg-press', JSON.stringify(s && { name: s.name, ids: s.exercises.map((e) => e.id) }));
    await app2.close();
  }
}
