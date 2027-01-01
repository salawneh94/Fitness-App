// The AI coach. The coach server is stood in for here, so this checks the app's side: what it
// sends (the person's data, their words, the history exactly as it came back), the proposed
// changes it shows and applies, and what it says when the coach can't answer.
import { readFileSync } from 'node:fs';
import { EX, createBackend, openApp, profileRow } from '../lib/harness.mjs';

const THINKING = { type: 'thinking', thinking: '', signature: 'sig-abc' };

export default async function ({ check, errors, shot }) {
  const backend = createBackend()
    .seed('profiles', profileRow())
    .seed('scheduled_workouts', [
      { id: 'mon', day: 'Mon', name: 'Push', exercises: [EX.bench, EX.ohp] },
      { id: 'thu', day: 'Thu', name: 'Legs', exercises: [EX.squat] },
    ]);
  const app = await openApp({ backend, errors });
  const { page } = app;

  // The stand-in coach: records each request, answers from a queue.
  const requests = [];
  const replies = [
    { status: 200, body: { stop_reason: 'tool_use', remaining: 299, content: [
      THINKING,
      { type: 'text', text: "Sorry about the shoulder. **Dumbbells** let each arm find a comfortable path, so they're usually kinder:\n- lighter than the bar to start\n- stop if it's sharp" },
      { type: 'tool_use', id: 'toolu_1', name: 'swap_exercise', input: { day: 'Mon', from_exercise_id: 'bench-press', to_exercise_id: 'db-bench-press', reason: 'Easier on the shoulder' } },
    ] } },
    { status: 200, body: { stop_reason: 'end_turn', remaining: 298, content: [{ type: 'text', text: "Done — see how it feels on Monday." }] } },
    { status: 429, body: { error: 'quota', limit: 300 } },
    { status: 200, body: { stop_reason: 'refusal', content: [] } },
    { status: 403, body: { error: 'subscription' } },
    { status: 413, body: { error: 'too_long' } },
    { status: 200, wait: 1500, body: { stop_reason: 'end_turn', remaining: 297, content: [{ type: 'text', text: 'A late answer' }] } },
    { status: 200, body: { stop_reason: 'end_turn', remaining: 296, content: [{ type: 'text', text: 'Good to go.' }] } },
  ];
  await page.route('**/functions/v1/coach', async (route) => {
    requests.push(JSON.parse(route.request().postData() ?? '{}'));
    const r = replies.shift();
    if (r.wait) await new Promise((ok) => setTimeout(ok, r.wait));
    await route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
  });

  await page.getByLabel('Ask your coach').click();
  await app.settle(600);
  // ===== Nothing is sent without a yes ==============================================================
  check('first it asks: who gets the data, and what', (await page.getByText('Share your data with the AI coach?', { exact: true }).count()) === 1
    && (await page.getByText(/run by Anthropic, an outside company/).count()) === 1 && (await page.getByText(/any from Apple Health or Health Connect/).count()) === 1);
  check('…with nowhere to type until then', (await page.getByLabel('Message to coach').count()) === 0);
  await shot(page, 'consent');
  await page.getByText('Not now', { exact: true }).click();
  await app.settle(500);
  await page.getByLabel('Ask your coach').click();
  await app.settle(500);
  check('"Not now" closes it, and it asks again next time', (await page.getByText('Agree and start', { exact: true }).count()) === 1);
  await page.getByText('Agree and start', { exact: true }).click();
  await app.settle(400);
  check('nothing was sent before agreeing', requests.length === 0);
  check('the coach opens with questions to start from', (await page.getByText('How is my training going this month?', { exact: true }).count()) === 1);
  await shot(page, 'empty');

  const input = page.getByLabel('Message to coach');
  await input.fill('My shoulder twinges on bench. What should I do?');
  await page.getByLabel('Send to coach').click();
  await app.settle(800);

  const first = requests[0]?.messages ?? [];
  const firstText = (first[0]?.content ?? []).map((b) => b.text ?? '').join('\n');
  check('it sends the person’s data with the message', first.length === 1 && firstText.includes('<app_data>') && firstText.includes('- Mon: Push — bench-press (Barbell Bench Press)'));
  check('…and what they typed, last', first[0]?.content.at(-1)?.text === 'My shoulder twinges on bench. What should I do?');
  check('their bubble shows only what they typed', (await page.getByText('My shoulder twinges on bench. What should I do?', { exact: true }).count()) === 1 && (await page.getByText(/app_data/).count()) === 0);
  check('the reply reads as text, with its list', (await page.getByText('lighter than the bar to start', { exact: true }).count()) === 1);
  const card = 'Monday: swap Barbell Bench Press for Dumbbell Bench Press';
  check('a proposed change shows as a card to confirm', (await page.getByLabel(`Proposed change: ${card}`).count()) === 1 && (await page.getByText('Easier on the shoulder', { exact: true }).count()) === 1);
  check('…and isn’t applied until confirmed', (await app.state()).scheduledWorkouts.find((w) => w.day === 'Mon').exercises[0].id === 'bench-press');
  await shot(page, 'proposal');

  await page.getByLabel(`Apply: ${card}`).click();
  await app.settle(500);
  const mon = (await app.state()).scheduledWorkouts.find((w) => w.day === 'Mon');
  check('Apply changes the plan', mon.exercises.map((e) => e.id).join() === 'db-bench-press,ohp' && mon.exercises[0].sets === 4);
  check('…and syncs it', backend.find('scheduled_workouts', (r) => r.day === 'Mon')?.exercises?.[0]?.id === 'db-bench-press');
  check('the card says it was applied', (await page.getByText('Applied to your plan', { exact: true }).count()) === 1 && (await page.getByLabel(`Apply: ${card}`).count()) === 0);

  await input.fill('Thanks!');
  await page.getByLabel('Send to coach').click();
  await app.settle(800);
  const second = requests[1]?.messages ?? [];
  check('the history goes back exactly as it came, thinking block and all', JSON.stringify(second[1]?.content?.[0]) === JSON.stringify(THINKING) && second[1]?.content?.length === 3);
  const results = second[2]?.content ?? [];
  check('the answer to the proposal goes back first', results[0]?.type === 'tool_result' && results[0].tool_use_id === 'toolu_1' && results[0].content === `Applied: ${card}.`, JSON.stringify(results[0]));
  check('the data goes again only because the plan changed', results.some((b) => b.text?.includes('db-bench-press (Dumbbell Bench Press)')));
  check('the reply arrives', (await page.getByText('Done — see how it feels on Monday.', { exact: true }).count()) === 1);
  check('the month’s count is shown', (await page.getByText('298 messages left this month', { exact: true }).count()) === 1);
  await shot(page, 'applied');

  await input.fill('One more thing');
  await page.getByLabel('Send to coach').click();
  await app.settle(800);
  check('out of messages: says so, and keeps what was typed', ((await page.getByLabel('Coach problem').textContent()) ?? '').startsWith("You've used this month's coach messages") && (await input.inputValue()) === 'One more thing');
  const saved = async () => page.evaluate(() => JSON.parse(localStorage.getItem('coach-conversation') ?? '{}').state?.turns?.length ?? 0);
  check('…without a broken turn left in the history', (await saved()) === 4, String(await saved()));

  await page.getByLabel('Send to coach').click();
  await app.settle(800);
  check('a declined request says so, and the conversation carries on', ((await page.getByLabel('Coach problem').textContent()) ?? '').startsWith("The coach can't help with that one") && requests[3]?.messages?.length === 5);

  await page.getByLabel('New conversation').click();
  await app.settle(300);
  check('a new conversation starts fresh', (await page.getByText('How is my training going this month?', { exact: true }).count()) === 1 && (await page.getByText('Thanks!', { exact: true }).count()) === 0);

  // ===== Not subscribed, and a chat with no room left ===============================================
  const problem = async () => ((await page.getByLabel('Coach problem').textContent().catch(() => '')) ?? '');
  const send = async (text, ms = 800) => {
    await input.fill(text);
    await page.getByLabel('Send to coach').click();
    await app.settle(ms);
  };
  await send('Am I subscribed?');
  check('without a subscription, it says that', (await problem()).startsWith('The coach comes with a subscription'), await problem());
  await send('A long story');
  check('a full chat says so, not "check your connection"', (await page.getByLabel('Chat full').count()) === 1 && (await page.getByText(/your message comes with you/).count()) === 1);
  await shot(page, 'full');
  await page.getByText('Start a new chat', { exact: true }).click();
  await app.settle(300);
  check('…and a new one keeps what was typed', (await input.inputValue()) === 'A long story');

  // The app's own count has to match the server's, or it finds out the hard way.
  const limit = (file) => Number(readFileSync(new URL(file, import.meta.url), 'utf8').match(/MAX_(?:TURNS|MESSAGES) = (\d+)/)[1]);
  check('the app and the server agree on how long a chat can be', limit('../../src/lib/coach.ts') === limit('../../../../supabase/functions/coach/access.ts'));

  // ===== A reply that comes too late ================================================================
  await send('Slow question', 300);
  await page.getByLabel('New conversation').click();
  await app.settle(2200);
  check('a reply to a cleared conversation doesn’t bring it back', (await saved()) === 0 && (await page.getByText('A late answer').count()) === 0);

  // ===== Changing your mind, and signing out =========================================================
  await send('Ready?');
  check('the chat still works after all that', (await page.getByText('Good to go.', { exact: true }).count()) === 1);
  const asked = requests.length;
  await page.getByText('Stop sharing my data', { exact: true }).click();
  await app.settle(400);
  check('"Stop sharing" clears the chat and asks before anything else is sent', (await saved()) === 0 && (await page.getByText('Agree and start', { exact: true }).count()) === 1 && requests.length === asked);
  await page.getByText('Agree and start', { exact: true }).click();
  replies.push({ status: 200, body: { stop_reason: 'end_turn', remaining: 295, content: [{ type: 'text', text: 'Noted.' }] } });
  await app.settle(300);
  await send('Something private');
  check('a private chat is on the phone', (await saved()) === 2);
  await page.getByLabel('Close coach').click();
  await app.settle(500);
  await app.tab('Profile');
  await page.getByText('Sign out', { exact: true }).click();
  await page.getByText('Yes, sign out', { exact: true }).click();
  await app.settle(1500);
  const left = await page.evaluate(() => localStorage.getItem('coach-conversation') ?? '');
  check('signing out takes it, and the permission, off the phone', !left.includes('Something private') && !left.includes('"consented":true'), left.slice(0, 200));
}
