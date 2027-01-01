// Apple Health / Health Connect: connect from Profile, and steps, sleep, weight and cardio come in
// — without overwriting what was typed, and never twice. The web has no health store, so the test
// build accepts a stand-in on window.
import { createBackend, iso, openApp, profileRow, sessionRow } from '../lib/harness.mjs';

const RUN = 'a1b2c3d4-e5f6-4a5b-8c7d-0123456789ab';
const snapshot = {
  steps: [{ date: iso(2), steps: 11234 }, { date: iso(1), steps: 9876 }, { date: iso(0), steps: 4321 }],
  sleep: [{ date: iso(1), hours: 7.4 }, { date: iso(0), hours: 6.8 }],
  weights: [{ date: iso(2), weightKg: 83.9 }, { date: iso(0), weightKg: 83.1 }],
  workouts: [
    { id: RUN, date: iso(1), activity: 'run', durationMin: 31.5, distanceKm: 5.24 },
    // Already logged by hand in the app: same day, same kind, about as long.
    { id: 'b1b2c3d4-e5f6-4a5b-8c7d-0123456789ab', date: iso(2), activity: 'walk', durationMin: 41 },
  ],
};

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('steps_entries', { date: iso(2), steps: 15000 }) // more than the phone counted
    .seed('sleep_entries', { date: iso(1), hours: 8 }) // typed in
    .seed('workout_logs', sessionRow('walk', iso(2), 'Walk', {}, { exercise_logs: null, duration_min: 40, cardio: [{ activity: 'walk', durationMin: 40 }] }));
  const app = await openApp({
    backend, errors,
    init: [(snap) => { window.__E2E_HEALTH__ = { available: true, grant: true, snapshot: snap }; }, snapshot],
  });
  const { page } = app;

  await app.tab('Profile');
  await app.settle(600);
  const connect = page.getByLabel('Connect Apple Health');
  check('Profile offers to connect the phone’s health app', (await connect.count()) === 1);
  check('…saying what it reads', (await page.getByText('Runs, walks, rides, swims', { exact: true }).count()) === 1 && (await page.getByText(/^Read only/).count()) === 1);
  await connect.scrollIntoViewIfNeeded();
  await shot(page, 'connect');
  await connect.click();
  await app.settle(1200);

  const result = ((await page.getByLabel('Health sync result').textContent()) ?? '').trim();
  check('connecting syncs straight away, and says what came in', result === 'Added 2 days of steps, 1 night of sleep, 2 weigh-ins and 1 workout.', result);
  const state = await app.state();
  const steps = Object.fromEntries(state.stepsHistory.map((s) => [s.date, s.steps]));
  check('steps: the phone’s count where it’s higher, the typed one where it isn’t', steps[iso(2)] === 15000 && steps[iso(1)] === 9876 && steps[iso(0)] === 4321);
  const sleep = Object.fromEntries(state.sleepHistory.map((s) => [s.date, s.hours]));
  check('sleep: typed-in nights are kept', sleep[iso(1)] === 8 && sleep[iso(0)] === 6.8);
  check('weight: the latest reading becomes the profile weight', state.profile.weightKg === 83.1);
  const run = state.workoutLogs.find((w) => w.id === RUN);
  check('a watch run comes in as a cardio session', run?.workoutName === 'Run' && run.cardio?.[0]?.distanceKm === 5.24 && run.durationMin === 32);
  check('…but not a walk already logged by hand', state.workoutLogs.filter((w) => w.date === iso(2)).length === 1);
  check('it all syncs to the account', backend.find('workout_logs', (r) => r.id === RUN)?.cardio?.[0]?.activity === 'run' && backend.find('sleep_entries', (r) => r.date === iso(0))?.hours === 6.8);
  check('connected, with when it last synced', (await page.getByText(/^Connected · synced just now$/).count()) === 1);
  await shot(page, 'connected');

  await page.getByLabel('Sync Apple Health now').click();
  await app.settle(800);
  check('syncing again adds nothing twice', ((await page.getByLabel('Health sync result').textContent()) ?? '').trim() === 'Up to date — nothing new.' && (await app.state()).workoutLogs.filter((w) => w.id === RUN).length === 1);

  await page.getByLabel('Disconnect Apple Health').click();
  await app.settle(300);
  check('disconnecting stops it, keeping what came in', (await page.getByLabel('Connect Apple Health').count()) === 1 && (await app.state()).workoutLogs.some((w) => w.id === RUN));

  // The next person to sign in on this phone mustn't get this one's health data.
  await page.getByLabel('Connect Apple Health').click();
  await app.settle(800);
  const link = async () => page.evaluate(() => JSON.parse(localStorage.getItem('health-link') ?? '{}').state ?? {});
  check('connected again', (await link()).connected === true);
  await page.getByText('Sign out', { exact: true }).click();
  await page.getByText('Yes, sign out', { exact: true }).click();
  await app.settle(1500);
  check('signing out disconnects the phone’s health data', (await link()).connected === false && (await link()).lastSyncAt === null);
}
