// Appearance: Classic, Ember or Aurora, chosen in Profile, applied to every screen and remembered.
import { EX, createBackend, openApp, profileRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });
const LIT = { classic: '#22d3ee', ember: '#ff7a3d', aurora: '#4de8ff' };

export default async function ({ check, errors, shot }) {
  const backend = createBackend().seed('profiles', profileRow()).seed('scheduled_workouts', { id: 't', day: DAY, name: 'Push', exercises: [EX.bench, EX.ohp] });
  const app = await openApp({ backend, errors });
  const { page } = app;
  const litFill = () => page.locator('[aria-label^="Today trains:"] path[fill]').evaluateAll((ps) => [...new Set(ps.map((p) => p.getAttribute('fill')))]);
  const pick = (name) => page.getByRole('radio', { name: `${name} theme` });

  await app.tab('Workouts');
  check('the app starts in Ember', (await litFill()).includes(LIT.ember));
  await app.tab('Profile');
  check('Profile offers three looks, Ember chosen', (await pick('Ember').getAttribute('aria-checked')) === 'true' && (await pick('Classic').count()) === 1 && (await pick('Aurora').count()) === 1);
  await pick('Classic').click();
  await app.settle(800);
  await app.tab('Workouts');
  await app.settle(800);
  let fills = await litFill();
  check('choosing Classic recolours the other screens at once', fills.includes(LIT.classic) && !fills.includes(LIT.ember), JSON.stringify(fills));
  await shot(page, 'classic');

  await page.reload();
  await app.settle(2000);
  await app.tab('Workouts');
  await app.settle(800);
  check('…and is remembered', (await litFill()).includes(LIT.classic));

  await app.tab('Profile');
  await pick('Aurora').click();
  await app.settle(800);
  await app.tab('Workouts');
  await app.settle(800);
  fills = await litFill();
  check('Aurora too', fills.includes(LIT.aurora) && !fills.includes(LIT.classic), JSON.stringify(fills));
  await shot(page, 'aurora');
  await app.tab('Profile');
  await pick('Ember').click();
  await app.settle(800);
  await app.tab('Workouts');
  await app.settle(800);
  check('and back to Ember', (await litFill()).includes(LIT.ember));
  await shot(page, 'ember');
  check('nothing broke on the way', errors.length === 0, JSON.stringify(errors).slice(0, 400));
  await app.close();
}
