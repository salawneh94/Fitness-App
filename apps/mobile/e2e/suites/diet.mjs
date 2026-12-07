// Diet and allergies: asked during sign-up, changeable in the profile, and kept on the server.
import { createBackend, openApp, profileRow } from '../lib/harness.mjs';

export default async function ({ check, errors, shot }) {
  // ===== Sign-up asks =================================================================================
  {
    const backend = createBackend();
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    await page.getByPlaceholder('Jane Doe').fill('Rami');
    const next = () => page.getByText('Continue', { exact: true }).click();
    for (let i = 0; i < 7; i++) await next();
    check('sign-up asks how you eat, before the summary', (await page.getByText('How do you eat?').count()) === 1);
    check('…defaulting to no restrictions', (await page.getByRole('radio', { name: 'No restrictions' }).getAttribute('aria-checked')) === 'true');
    await page.getByRole('radio', { name: 'Vegetarian' }).click();
    await page.getByRole('checkbox', { name: 'Allergic to peanuts' }).click();
    await page.getByRole('checkbox', { name: 'Allergic to sesame' }).click();
    await page.getByRole('checkbox', { name: 'Allergic to sesame' }).click(); // changed their mind
    check('allergies toggle on and off', (await page.getByRole('checkbox', { name: 'Allergic to peanuts' }).getAttribute('aria-checked')) === 'true'
      && (await page.getByRole('checkbox', { name: 'Allergic to sesame' }).getAttribute('aria-checked')) === 'false');
    await shot(page, 'signup');
    await next();
    await page.getByText('Start Tracking', { exact: true }).click();
    await app.settle(800);
    const p = (await state()).profile;
    check('the answers are saved on the profile', p?.diet === 'vegetarian' && JSON.stringify(p?.allergies) === '["peanuts"]', JSON.stringify(p && { diet: p.diet, allergies: p.allergies }));
    const row = backend.rows('profiles')[0];
    check('…and on the server', row?.diet === 'vegetarian' && JSON.stringify(row?.allergies) === '["peanuts"]', JSON.stringify(row && { diet: row.diet, allergies: row.allergies }));
    await app.close();
  }

  // ===== An existing account: no answer yet means no restriction; edit in Profile ======================
  {
    const backend = createBackend().seed('profiles', profileRow());
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    await app.tab('Profile');
    check('a profile from before the question reads as no restrictions', (await page.getByRole('radio', { name: 'No restrictions' }).getAttribute('aria-checked')) === 'true');
    await page.getByRole('radio', { name: 'Halal' }).click();
    await page.getByRole('checkbox', { name: 'Allergic to shellfish' }).click();
    await page.getByText('Save Changes', { exact: true }).click();
    await app.settle(800);
    const p = (await state()).profile;
    check('Profile changes them', p.diet === 'halal' && JSON.stringify(p.allergies) === '["shellfish"]');
    check('…on the server too', backend.rows('profiles')[0].diet === 'halal' && JSON.stringify(backend.rows('profiles')[0].allergies) === '["shellfish"]');
    check('…keeping the rest of the profile', p.name === 'Sam' && p.weightKg === 84);
    await app.close();
  }
}
