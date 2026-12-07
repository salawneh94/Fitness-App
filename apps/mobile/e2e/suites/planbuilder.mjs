// Build my plan: answers in, a week out — days, gym/home, kit, muscle frequency, cardio — saved and applied.
import { createBackend, openApp, profileRow } from '../lib/harness.mjs';

const KIT = { barbell: /barbell|ez-bar|t-bar/i, cable: /cable/i, machine: /machine/i };

export default async function ({ check, errors, shot }) {
  // ===== From the Plans tab ===========================================================================
  {
    const backend = createBackend().seed('profiles', profileRow({ preferred_days_per_week: 3 }));
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    const tap = (name, role = 'radio') => page.getByRole(role, { name, exact: true }).click();
    const next = () => page.getByText(/^(Next|See my plan)$/).click();

    await app.tab('Plans');
    await page.getByLabel('Build my plan').click();
    await app.settle(300);
    const lifting = async () => (await page.getByRole('checkbox', { name: /^Lift on / }).evaluateAll((els) => els.filter((e) => e.getAttribute('aria-checked') === 'true').map((e) => e.getAttribute('aria-label').slice(8)))).join();
    check('it opens on the days, from what sign-up said: 3 days, spread out', (await lifting()) === 'Mon,Wed,Sat' && (await page.getByText('3 days a week').count()) === 1);
    for (const d of ['Wed', 'Sat', 'Tue', 'Thu', 'Fri']) await tap(`Lift on ${d}`, 'checkbox');
    await tap('60 min');
    await tap('Intermediate');
    await next();

    check('then where: each day, gym or home', (await page.getByRole('radio', { name: 'Fri at home' }).count()) === 1);
    await tap('Fri at home');
    check('…asking what there is at home once a day is at home', (await page.getByText('What do you have at home?').count()) === 1);
    await tap('Prefer Machines', 'checkbox');
    await next();

    await tap('Chest: 1 times a week');
    await tap('Abs & core: 3 times a week');
    await tap('Glutes: more');
    await shot(page, 'muscles');
    await next();

    // Fat loss came with cardio on the two days that were free; those are lifting days now.
    check('cardio starts from the goal: fat loss suggests two days', (await page.getByRole('checkbox', { name: 'Cardio on Tue' }).getAttribute('aria-checked')) === 'true');
    await tap('Cardio on Tue', 'checkbox');
    await tap('Cardio on Thu', 'checkbox');
    await tap('Cardio on Wed', 'checkbox');
    await tap('Run');
    await tap('Cardio 20 min');
    await next();
    await app.settle(300);

    const summary = await page.getByLabel('Plan summary').innerText();
    check('the plan shows each area’s times and sets', /Chest\n1× · \d+ sets/.test(summary) && /Abs & core\n3× · \d+ sets/.test(summary) && /Cardio\n1× · 20 min/.test(summary), summary);
    const dayCards = await page.getByLabel(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun): /).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    check('one card per day, cardio on its own day, Friday at home', JSON.stringify(dayCards.map((l) => l.slice(0, 3))) === JSON.stringify(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
      && dayCards.includes('Wed: Cardio · 20 min') && dayCards.some((l) => /^Fri: .+ · Home$/.test(l)), JSON.stringify(dayCards));
    await shot(page, 'preview');

    // Rule one out: the week rebuilds without it.
    const firstOut = await page.getByLabel(/^Not /).first().getAttribute('aria-label');
    const name = firstOut.slice(4);
    await page.getByLabel(firstOut).click();
    await app.settle(300);
    check('"not this one" rebuilds the week without it', (await page.getByLabel(`Not ${name}`).count()) === 0, name);

    await page.getByText(/^(Use this plan|Replace my plan with this)$/).click();
    await app.settle(600);
    const s = await state();
    const byDay = Object.fromEntries(s.scheduledWorkouts.map((w) => [w.day, w]));
    check('saving lays out the week', Object.keys(byDay).sort().join() === 'Fri,Mon,Thu,Tue,Wed' && byDay.Wed.exercises.map((e) => e.id).join() === 'running', JSON.stringify(Object.keys(byDay)));
    check('…the home day uses only home kit', byDay.Fri.exercises.every((e) => !KIT.barbell.test(e.equipment) && !KIT.cable.test(e.equipment) && !KIT.machine.test(e.equipment)),
      JSON.stringify(byDay.Fri.exercises.map((e) => e.equipment)));
    check('…the gym days lean to machines, as preferred', s.scheduledWorkouts.filter((w) => w.day !== 'Fri' && w.day !== 'Wed').flatMap((w) => w.exercises).filter((e) => KIT.machine.test(e.equipment)).length >= 4);
    check('…without the one ruled out', !s.scheduledWorkouts.some((w) => w.exercises.some((e) => e.name === name)));
    check('the answers are kept on the profile, and synced', s.profile.activePlan.templateId === 'custom' && s.profile.trainingPrefs.homeDays.includes('Fri')
      && backend.rows('profiles')[0].training_prefs?.areas?.chest?.frequency === 1 && backend.rows('scheduled_workouts').length === 5);
    check('Plans calls it your own plan', (await page.getByText('Your own plan', { exact: true }).count()) === 1);
    await page.getByLabel('Build my plan').click();
    await app.settle(300);
    check('rebuilding starts from the last answers', (await page.getByText('4 days a week').count()) === 1);
    await app.close();
  }

  // ===== During sign-up ===============================================================================
  {
    const backend = createBackend();
    const app = await openApp({ backend, errors });
    const { page, state } = app;
    await page.getByPlaceholder('Jane Doe').fill('Noor');
    for (let i = 0; i < 9; i++) await page.getByText('Continue', { exact: true }).click();
    await page.getByLabel('Build a plan around me').click();
    await app.settle(300);
    for (let i = 0; i < 4; i++) await page.getByText(/^(Next|See my plan)$/).click();
    await page.getByText('Use this plan', { exact: true }).click();
    await app.settle(300);
    check('sign-up can end with a plan built from the answers', (await page.getByText(/^Your own plan: /).count()) === 1);
    await page.getByText('Start Tracking', { exact: true }).click();
    await app.settle(800);
    const s = await state();
    check('…and that is the plan laid out', s.profile.activePlan?.templateId === 'custom' && s.scheduledWorkouts.length >= 4 && !!s.profile.trainingPrefs);
    await app.close();
  }
}
