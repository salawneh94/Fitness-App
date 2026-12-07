// After the last set: the weight lifted and what that's the weight of, a lifetime milestone, the
// change since last time, "how did it feel?" with the likely reasons, and a card to share.
import { EX, createBackend, iso, openApp, playWorkout, profileRow, sessionRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { day: DAY, name: 'Strength', exercises: [EX.squat, EX.bench] })
    .seed('workout_logs', [
      // Last time: 80 × 10 × 3 squats and 60 × 8 × 2 bench — 3,360 kg.
      sessionRow('last', iso(7), 'Strength', { squat: [[80, 10], [80, 10], [80, 10]], bench: [[60, 8], [60, 8]] }),
      // Older work, so today takes the lifetime total past 10 tonnes.
      sessionRow('old', iso(14), 'Pull', { deadlift: Array.from({ length: 8 }, () => [100, 5]) }),
    ])
    .seed('sleep_entries', { date: iso(0), hours: 5 });
  const app = await openApp({ backend, errors });
  const { page } = app;

  await app.tab('Workouts');
  await page.getByLabel(`${DAY}: Strength`, { exact: true }).click();
  await app.settle();
  await page.getByText('Start workout', { exact: true }).last().click();
  await app.settle();
  // 82.5 × 10 × 3 and 62.5 × 8 × 2: 3,475 kg.
  await playWorkout(app, [[[82.5, 10], [82.5, 10], [82.5, 10]], [[62.5, 8], [62.5, 8]]]);
  await app.settle(800);

  check('the total weight lifted, in kg', (await page.getByText('3,475 kg', { exact: true }).count()) === 1);
  const equivalent = await page.getByText(/^That's about [\d.]+ /).textContent().catch(() => '');
  check('…and what that is the weight of', /^That's about [\d.]+ \S/.test(equivalent ?? ''), equivalent);
  check('personal bests are on the card', (await page.getByText(/new personal best/i).count()) >= 1);
  check('crossing 10 tonnes in total is called out', (await page.getByLabel("Milestone: You've now lifted 10 tonnes in total.").count()) === 1);
  const versus = page.getByLabel('Versus last time');
  check('compared with the last Strength session', (await versus.getByText(/\+3% weight lifted · \+0 reps/).count()) === 1, await versus.textContent().catch(() => ''));
  check('no reasons before a feeling is picked', (await page.getByLabel('Why it felt this way').count()) === 0);
  await shot(page, 'recap');

  await page.getByLabel('Felt rough', { exact: true }).click();
  await app.settle(300);
  check('the picked feeling is marked', (await page.getByLabel('Felt rough', { exact: true }).getAttribute('aria-checked')) === 'true');
  const why = page.getByLabel('Why it felt this way');
  check('after a rough one: what may have held you back', (await why.getByText('What may have held you back').count()) === 1);
  check('…short sleep leads', ((await why.getByText(/Only 5 h of sleep last night/).count()) === 1), await why.textContent().catch(() => ''));
  await page.getByText('How did it feel?').scrollIntoViewIfNeeded();
  await shot(page, 'feel');

  // Share: on the web the card is drawn to a PNG and downloaded.
  const download = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.getByLabel('Share workout card').click();
  const file = await download;
  check('sharing makes a PNG of the card', !!file && /^locked-in-strength-\d{4}-\d{2}-\d{2}\.png$/.test(file.suggestedFilename()), file?.suggestedFilename());
  if (file) await file.saveAs('e2e/.screenshots/finish-shared-card.png');

  await page.getByText('Save', { exact: true }).last().click();
  await app.settle(800);
  const log = (await app.state()).workoutLogs.find((w) => w.date === iso(0));
  check('the feeling is saved with the session', log?.feel === 1, JSON.stringify(log?.feel));
  check('…and synced', backend.find('workout_logs', (r) => r.date === iso(0))?.feel === 1);
}
