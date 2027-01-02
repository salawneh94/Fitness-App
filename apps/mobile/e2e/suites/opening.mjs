// The launch animation: plays once over the app, can be skipped, and never holds the app up.
import { createBackend, openApp, profileRow } from '../lib/harness.mjs';

const seeded = () => createBackend().seed('profiles', profileRow({ name: 'Sam Haddad' }));

export default async function ({ check, errors, shot }) {
  {
    const app = await openApp({ backend: seeded(), errors, wait: false });
    const opening = app.page.getByTestId('opening');
    await opening.waitFor({ timeout: 15000 });
    check('the opening covers the app at launch', (await opening.count()) === 1);
    const began = Date.now();
    await opening.waitFor({ state: 'detached', timeout: 6000 });
    check('…and is gone in under two seconds', Date.now() - began < 2000, `${Date.now() - began}ms`);
    check('the app is there when it ends', (await app.page.getByText(/Sam/).count()) > 0);
    await app.tab('Progress');
    await app.tab('Overview');
    check('it doesn’t play again while the app is open', (await opening.count()) === 0);
    await shot(app.page, 'after');
    await app.close();
  }
  {
    const app = await openApp({ backend: seeded(), errors, wait: false });
    const opening = app.page.getByTestId('opening');
    await opening.waitFor({ timeout: 15000 });
    await app.page.mouse.click(195, 300);
    await app.page.waitForTimeout(150);
    check('a tap skips it', (await opening.count()) === 0);
    await app.close();
  }
  {
    // Reduce Motion: no lifting, squashing or glow — the logo with its name, then the app.
    const app = await openApp({ backend: seeded(), errors });
    await app.page.emulateMedia({ reducedMotion: 'reduce' });
    await app.page.reload({ waitUntil: 'domcontentloaded' });
    const opening = app.page.getByTestId('opening');
    await opening.waitFor({ timeout: 15000 });
    const began = Date.now();
    const glow = [];
    while (await opening.count()) glow.push(await opening.locator('radialGradient').count());
    check('with Reduce Motion it’s a still logo, and shorter', glow.at(-1) === 0 && Date.now() - began < 1200, `${glow.join('')} ${Date.now() - began}ms`);
    await app.close();
  }
  {
    // A stopped clock: the animation can't advance, and the app still opens.
    const app = await openApp({ backend: seeded(), errors, wait: false, now: new Date(2027, 0, 4, 9, 0, 0) });
    const opening = app.page.getByTestId('opening');
    await opening.waitFor({ timeout: 15000 });
    await opening.waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
    check('if the animation stalls, the app opens anyway', (await opening.count()) === 0);
    await app.close();
  }
}
