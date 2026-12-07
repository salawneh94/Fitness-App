// Calisthenics: chosen at sign-up, a plan to match, progressions in the library, and moving up a variation.
import { createBackend, iso, openApp, profileRow } from '../lib/harness.mjs';

const DAY = new Date().toLocaleDateString('en-US', { weekday: 'short' });
const PUSH_UP = { id: 'push-up', name: 'Push-Up', category: 'chest', equipment: 'Bodyweight', sets: 3, reps: '12-20' };
const TUCK_L = { id: 'tuck-l-sit', name: 'Tuck L-Sit', category: 'core', equipment: 'Parallel Bars', sets: 3, reps: '10-20s' };
const session = (id, date, sets) => ({ id, date, workout_name: 'Calisthenics', duration_min: 40, calories_burned: null, notes: null, cardio: null,
  exercise_logs: [{ exerciseId: 'push-up', exerciseName: 'Push-Up', sets: sets.map((reps) => ({ weightKg: 0, reps })) }] });

export default async function ({ check, errors, shot }) {
  // ===== Sign-up ======================================================================================
  {
    const backend = createBackend();
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    await page.getByPlaceholder('Jane Doe').fill('Lina');
    const next = () => page.getByText('Continue', { exact: true }).click();
    for (let i = 0; i < 6; i++) await next();
    check('sign-up asks where you train', (await page.getByText('Where do you train?').count()) === 1);
    await page.getByRole('radio', { name: 'Calisthenics' }).click();
    await shot(page, 'signup');
    for (let i = 0; i < 3; i++) await next();
    check('…and recommends a calisthenics plan', (await page.getByText(/We'll start you on Calisthenics/).count()) === 1);
    await page.getByText('Start Tracking', { exact: true }).click();
    await app.settle(800);
    const s = await state();
    check('the profile says calisthenics, here and on the server', s.profile.trainingStyle === 'calisthenics' && backend.rows('profiles')[0]?.training_style === 'calisthenics');
    check('the week is laid out from a calisthenics plan', s.profile.activePlan?.templateId?.startsWith('calisthenics-')
      && s.scheduledWorkouts.flatMap((w) => w.exercises).every((e) => !/barbell|dumbbell|machine|cable/i.test(e.equipment)), JSON.stringify(s.profile.activePlan));
    await app.close();
  }

  // ===== The library's calisthenics view ==============================================================
  {
    const app = await openApp({ backend: createBackend().seed('profiles', profileRow()), errors });
    const { page } = app;
    await app.tab('Workouts');
    await page.getByLabel('Open exercise library').click();
    await app.settle(300);
    await page.getByRole('radiogroup', { name: 'Body part' }).getByRole('radio', { name: 'Calisthenics', exact: true }).click();
    await app.settle(300);
    const body = await page.locator('body').innerText();
    check('calisthenics has its own view, by progression', ['PUSH-UP PROGRESSION', 'PULL-UP PROGRESSION', 'HANDSTAND PROGRESSION', 'MUSCLE-UP PROGRESSION', 'FRONT LEVER PROGRESSION'].every((h) => body.includes(h)));
    check('…easiest first', body.indexOf('Wall Push-Up') < body.indexOf('Knee Push-Up') && body.indexOf('Knee Push-Up') < body.indexOf('Archer Push-Up') && body.indexOf('Archer Push-Up') < body.indexOf('One-Arm Push-Up'));
    await page.getByRole('radiogroup', { name: 'Calisthenics area' }).getByRole('radio', { name: 'Skills', exact: true }).click();
    await app.settle(200);
    const skills = await page.locator('body').innerText();
    check('areas narrow it: skills', skills.includes('HANDSTAND PROGRESSION') && !skills.includes('PUSH-UP PROGRESSION') && skills.includes('Start once you have 8 chest-to-bar pull-ups and 10 straight-bar dips.'));
    await shot(page, 'library');
    await page.getByRole('radiogroup', { name: 'Calisthenics area' }).getByRole('radio', { name: 'Everything', exact: true }).click();
    await page.getByLabel('Open Push-Up').first().click();
    await app.settle(300);
    check('an exercise shows where it sits in its progression', (await page.getByLabel('Push-up progression, level 4 of 8').count()) === 1);
    await page.getByLabel('Harder: Diamond Push-Up').click();
    await app.settle(300);
    check('…and steps to the next one', (await page.getByLabel('Push-up progression, level 5 of 8').count()) === 1);
    await app.close();
  }

  // ===== Moving up a variation ========================================================================
  {
    const backend = createBackend()
      .seed('profiles', profileRow({ training_style: 'calisthenics' }))
      .seed('scheduled_workouts', { id: 'today', day: DAY, name: 'Calisthenics', exercises: [PUSH_UP, TUCK_L] })
      // 20 push-ups on every set: the top of 12–20.
      .seed('workout_logs', session('s1', iso(3), [20, 20, 21]));
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    await app.tab('Workouts');
    await page.getByLabel(`${DAY}: Calisthenics`, { exact: true }).click();
    await app.settle(300);
    check('the day says where push-ups sit in their progression', (await page.getByText('Push-up progression · level 4 of 8').count()) >= 1);
    check('…and that the next one is earned', (await page.getByLabel('Ready to move up to Diamond Push-Up').count()) === 1);
    await page.getByLabel('Close').last().click().catch(() => {});
    await page.keyboard.press('Escape');
    await app.settle(400);

    await page.getByText('Start workout', { exact: true }).first().click();
    await app.settle();
    check('the player offers it too', (await page.getByLabel('Ready to move up to Diamond Push-Up').count()) === 1 && (await page.getByText('You hit 20 reps on every set last time').count()) === 1);
    await shot(page, 'move-up');
    await page.getByText('Move up to Diamond Push-Up').click();
    await app.settle(400);
    check('moving up swaps in the harder variation', (await page.getByText('Diamond Push-Up', { exact: true }).count()) >= 1);
    const plan = (await state()).scheduledWorkouts.find((w) => w.day === DAY);
    check('…in the plan too, keeping the sets', plan.exercises[0].id === 'diamond-push-up' && plan.exercises[0].sets === 3);

    await page.getByText('Next Exercise', { exact: true }).click();
    await app.settle(200);
    check('a hold is logged in seconds', (await page.getByPlaceholder('sec', { exact: true }).count()) === 1);
    await page.getByPlaceholder('sec', { exact: true }).fill('18');
    await page.getByLabel('Log set').click();
    await app.settle(200);
    await page.getByLabel('Skip rest').click();
    check('…and shown as seconds', (await page.getByText('18 s', { exact: true }).count()) === 1);
    await app.close();
  }
}
