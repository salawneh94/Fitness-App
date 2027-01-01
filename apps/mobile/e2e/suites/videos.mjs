// The app's own exercise demos: a clip listed on the server plays in place, silent and looping;
// anything without one (or whose clip can't load) falls back to the YouTube demo.
import { fileURLToPath } from 'node:url';
import { EX, createBackend, openApp, profileRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });
const CLIP = fileURLToPath(new URL('../fixtures/demo.mp4', import.meta.url));

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Push', exercises: [EX.bench, EX.ohp, EX.row] })
    // Bench has a clip; OHP is listed but its file is missing; the row has none.
    .seed('exercise_videos', [{ exercise_id: 'bench-press', path: 'bench-press.mp4', version: 2 }, { exercise_id: 'ohp', path: 'ohp.mp4', version: 1 }]);
  backend.videoFiles = { 'bench-press.mp4': CLIP };
  const app = await openApp({ backend, errors });
  const { page } = app;
  // The YouTube fallback: its in-app player is a native WebView with no web build, so the check is its link.
  const youtube = () => page.getByText(/^(More videos on YouTube|Search YouTube)$/).count();
  // A failed clip load is expected below (OHP's file is missing) — it's what the fallback is for.
  const before = errors.length;

  await app.tab('Workouts');
  await page.getByText('Start workout', { exact: true }).first().click();
  await app.settle();
  await page.getByText('How to do it', { exact: true }).click();
  await app.settle(1500);
  const video = page.locator('video');
  check('an exercise with its own clip plays it in the app', (await video.count()) === 1);
  check('…the versioned clip from the exercise-videos bucket', /\/storage\/v1\/object\/public\/exercise-videos\/bench-press\.mp4\?v=2$/.test((await video.getAttribute('src')) ?? ''), await video.getAttribute('src'));
  const state = await video.evaluate((v) => ({ muted: v.muted, loop: v.loop, paused: v.paused, ready: v.readyState }));
  check('…silent, looping and playing by itself', state.muted && state.loop && !state.paused && state.ready >= 2, JSON.stringify(state));
  await shot(page, 'own-clip');
  await page.getByLabel('Pause Barbell Bench Press demo').click();
  await app.settle(300);
  check('tapping pauses it', (await video.evaluate((v) => v.paused)) && (await page.getByLabel('Play Barbell Bench Press demo').count()) === 1);
  check('the form cues are under the clip: set up, do it, avoid', (await page.getByText(/^Lie with your eyes under the bar/).count()) === 1 && (await page.getByText(/^Lower the bar to your mid-chest/).count()) === 1 && (await page.getByText(/^Bouncing the bar off your chest/).count()) === 1);
  check('…with a safety note on a lift that can pin you', (await page.getByLabel('Safety note').count()) === 1 && (await page.getByText(/^Use a spotter or safety bars/).count()) === 1);
  check('YouTube stays one tap away', (await page.getByText('More videos on YouTube').count()) === 1);
  await page.getByLabel('Close').last().click();
  await app.settle(600); // let the fade-out finish

  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(200);
  await page.getByText('How to do it', { exact: true }).click();
  await app.settle(2000);
  check('a clip that can’t load falls back to the YouTube demo', (await page.locator('video').count()) === 0 && (await youtube()) === 1);
  await page.getByLabel('Close').last().click();
  await app.settle(600); // let the fade-out finish
  errors.splice(before); // the missing clip's 404, on purpose

  await page.getByText('Next Exercise', { exact: true }).click();
  await app.settle(200);
  await page.getByText('How to do it', { exact: true }).click();
  await app.settle(500);
  check('an exercise with no clip still says how it’s done', (await page.getByText(/^Hold the bar just outside your knees/).count()) === 1);
  await shot(page, 'cues-only');
  check('an exercise with no clip uses YouTube, as before', (await page.locator('video').count()) === 0 && (await youtube()) === 1);
  await app.close();
}
