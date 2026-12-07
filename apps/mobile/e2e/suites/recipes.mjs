// Recipes for you: suggestions that follow the diet and allergies, the full recipe, logging a serving and saving it.
import { createBackend, datesFrom, openApp, profileRow } from '../lib/harness.mjs';

// 7 p.m.: dinner.
const NOW = new Date(2026, 11, 3, 19, 0, 0);
const d = datesFrom(NOW);
const MEATY = /chicken|turkey|beef|salmon|cod|tuna|prawn/i;
const PEANUT = /peanut|maple, banana/i; // the peanut-butter recipes
const names = (page) => page.getByLabel(/^Recipe: /).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace('Recipe: ', '')));

export default async function ({ check, errors, shot }) {
  // ===== Vegetarian, allergic to peanuts ==============================================================
  {
    const backend = createBackend().seed('profiles', profileRow({ diet: 'vegetarian', allergies: ['peanuts'] }));
    const app = await openApp({ backend, errors, now: NOW });
    const { page, state } = app;
    await app.tab('Nutrition');
    check('Nutrition has recipes, opening on the meal for the hour', (await page.getByRole('radio', { name: 'Recipes for dinner' }).getAttribute('aria-checked')) === 'true');
    let list = await names(page);
    check('…a few of them', list.length === 4, JSON.stringify(list));
    check('…none with meat or fish for a vegetarian', !list.some((n) => MEATY.test(n)), JSON.stringify(list));
    await page.getByRole('radio', { name: 'Recipes for breakfast' }).click();
    await app.settle(200);
    list = await names(page);
    check('switching meal switches the recipes', list.some((n) => /omelette|oats|scramble|pancakes|toast|yogurt/i.test(n)), JSON.stringify(list));
    check('…and nothing with peanuts for someone allergic', !list.some((n) => PEANUT.test(n)), JSON.stringify(list));
    await shot(page, 'list');

    await page.getByRole('radio', { name: 'Recipes for dinner' }).click();
    await app.settle(200);
    const first = (await names(page))[0];
    await page.getByLabel(`Recipe: ${first}`).click();
    await app.settle(300);
    const sheet = await page.locator('body').innerText();
    check('a recipe opens with its nutrition, ingredients and method', sheet.includes('Per serving') && sheet.includes('INGREDIENTS') && sheet.includes('METHOD'), first);
    const per = await page.getByLabel(/^Per serving: /).getAttribute('aria-label');
    const kcal = Number(per.match(/(\d+) kcal/)[1]);
    await shot(page, 'sheet');

    await page.getByLabel('More servings').click();
    check('servings change what gets logged', (await page.getByText(`Log to dinner · ${Math.round(kcal * 1.5)} kcal`).count()) === 1);
    await page.getByLabel('Save to My meals').click();
    await app.settle(300);
    check('saving puts it in My meals', (await state()).savedMeals.some((m) => m.name === first && m.items[0].calories === kcal));
    await page.getByText(`Log to dinner · ${Math.round(kcal * 1.5)} kcal`).click();
    await app.settle(500);
    const logged = (await state()).foodEntries.find((f) => f.name === first);
    check('logging adds it to dinner, today, at 1.5 servings', logged?.meal === 'dinner' && logged.date === d.iso(0) && logged.quantity === 1.5 && logged.calories === kcal,
      JSON.stringify(logged && { meal: logged.meal, quantity: logged.quantity, calories: logged.calories }));
    check('…and syncs', backend.find('food_entries', (r) => r.name === first)?.quantity === 1.5);
    await page.getByLabel(new RegExp(`^Undo: Logged ${first.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')} to dinner`)).click();
    await app.settle(600);
    check('undo takes it back off', !(await state()).foodEntries.some((f) => f.name === first));
    await app.close();
  }

  // ===== Halal ========================================================================================
  {
    const backend = createBackend().seed('profiles', profileRow({ diet: 'halal', goal: 'build_muscle' }));
    const app = await openApp({ backend, errors, now: NOW });
    const { page } = app;
    await app.tab('Nutrition');
    const list = await names(page);
    const meat = list.find((n) => /chicken|turkey|beef/i.test(n));
    check('halal still gets meat recipes', !!meat, JSON.stringify(list));
    await page.getByLabel(`Recipe: ${meat}`).click();
    await app.settle(300);
    check('…saying to use halal-certified meat', (await page.getByText('Use halal-certified meat.').count()) === 1);
    await app.close();
  }
}
