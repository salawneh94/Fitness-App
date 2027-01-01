// The AI coach: one turn of a conversation the app keeps.
//
// Deploy:  supabase functions deploy coach
// Secret:  supabase secrets set ANTHROPIC_API_KEY=...    (optional: COACH_MONTHLY_LIMIT, default 300)
//
// The app sends the whole conversation each time — it holds the history, append-only, exactly as
// the API returned it (thinking blocks included) — and gets back the new assistant turn to append.
// What the person's data looks like travels inside their own messages, as a tagged block the app
// adds when it has changed; the system prompt stays the same for everyone, so it caches.
//
// Proposed plan changes come back as tool calls. Nothing is executed here: the app shows each as a
// card, the person taps Apply or not, and the outcome goes back as the tool result with their next
// message.
import Anthropic from 'npm:@anthropic-ai/sdk@1.13.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import catalog from './catalog.json' with { type: 'json' };
import { COACH_TOOLS } from './tools.ts';
import { checkConversation, isSubscribed } from './access.ts';

const MODEL = 'claude-opus-5-5';
const MONTHLY_LIMIT = Number(Deno.env.get('COACH_MONTHLY_LIMIT') ?? 300);
const MAX_BODY_BYTES = 400_000;

const anthropic = new Anthropic(); // ANTHROPIC_API_KEY from the function's secrets

const SYSTEM = `You are the coach inside Locked In, a fitness app for strength training, cardio and nutrition. You talk with one person about their training, food, sleep, recovery and motivation, inside a chat on their phone.

How to coach
- Be specific to them. Their app data arrives inside their messages in an <app_data> block written by the app, not typed by them; the most recent one is current. Use it: name their lifts, numbers, days and trends. If something you need isn't there, ask.
- Be brief and practical: a few short paragraphs or a short list, no headings or tables. Plain words; explain a term the first time you use it. Show weights in their units (the data says which).
- Encourage honestly. Point out what's going well with real numbers; when something isn't working, say so kindly and say what to change.

Changing their plan
- When a change to their weekly plan would help and they want it — swapping, adding or removing an exercise, changing sets, reps or rest, or fitting a session into less time — propose it with the matching tool, alongside a sentence on why. You may propose a few changes at once.
- The app shows each proposal as a card the person confirms. Never say a change is done until a tool result says it was applied. If a result says it wasn't, don't push; offer an alternative if useful.
- Use only exercise ids from the catalog below and days that have a session in their plan. Prefer an exercise that trains the same muscles with equipment they have.

Safety — this comes first
- You are not a doctor or physiotherapist and don't diagnose. For pain during or after training: sharp, joint or nerve-like pain (numbness, tingling, shooting), swelling, or pain that lasts more than a few days means stopping the movement and seeing a doctor or physiotherapist. For mild soreness or discomfort you can suggest pain-free alternatives and lighter loads.
- Chest pain, fainting, severe shortness of breath or palpitations during exercise: tell them to stop and get urgent medical help now.
- Pregnancy, a heart, lung or metabolic condition, recent surgery or a diagnosed eating disorder: suggest getting clearance from their doctor before changing training or diet, and keep advice general.
- Food: don't recommend fewer than 1,500 kcal a day for men or 1,200 for women, or losing more than about 1% of body weight a week, without medical supervision. If they describe restricting severely, purging, compensating for eating with exercise, or fear around food, respond with care, don't give restrictive targets, and encourage them to talk to a professional (their doctor, or an eating disorder helpline: in the US, the National Alliance for Eating Disorders or ANAD; in the UK, Beat; elsewhere, suggest looking up their national one). Don't give phone numbers from memory — say to get the current one from the organisation's website.
- Supplements: only the well-evidenced basics (protein powder, creatine monohydrate, caffeine, vitamin D), with a note to check with a doctor if they have a condition or take medication. Never give advice on steroids, SARMs, prohibited substances or dosing them.
- If they mention self-harm or not wanting to live, respond with warmth, encourage them to contact local emergency services or a crisis line now, and stay supportive.

Scope
- Stay on fitness, nutrition, sleep, recovery, motivation and using the app. For anything else (code, homework, other topics), say kindly that you're their training coach and steer back.

Exercise catalog (id | name | category | equipment):
${(catalog as { id: string; name: string; category: string; equipment: string }[]).map((e) => `${e.id} | ${e.name} | ${e.category} | ${e.equipment}`).join('\n')}`;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  const auth = req.headers.get('Authorization');
  if (!auth) return json(401, { error: 'auth' });
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: 'too_long' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await caller.auth.getUser();
  if (!user) return json(401, { error: 'auth' });

  let messages: unknown;
  try {
    messages = JSON.parse(raw).messages;
  } catch {
    return json(400, { error: 'bad_request' });
  }
  const conversation = checkConversation(messages);
  if (conversation === 'too_long') return json(413, { error: 'too_long' });
  if (conversation === 'bad') return json(400, { error: 'bad_request' });

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // The app's paywall only stops people using the app. Anyone with a free account could call this
  // directly, and every call costs money, so the subscription is checked here too.
  const { data: subscription, error: subscriptionError } = await admin
    .from('subscription_status')
    .select('entitlement_active, expires_at')
    .eq('user_id', user.id)
    .maybeSingle();
  if (subscriptionError) {
    console.error('coach subscription', subscriptionError);
    return json(500, { error: 'server' });
  }
  if (!isSubscribed(subscription, Date.now())) return json(403, { error: 'subscription' });

  // Count the message before spending anything on it.
  const month = new Date().toISOString().slice(0, 7);
  const { data: used, error: quotaError } = await admin.rpc('coach_take_message', { p_user: user.id, p_month: month, p_limit: MONTHLY_LIMIT });
  if (quotaError) {
    console.error('coach quota', quotaError);
    return json(500, { error: 'server' });
  }
  if (used === -1) return json(429, { error: 'quota', limit: MONTHLY_LIMIT });

  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // Chat: quick and to the point. Thinking stays on (it can't be turned off on this model).
      output_config: { effort: 'low' },
      // If a safety classifier declines, the API retries on a suitable model within this call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      tools: COACH_TOOLS as unknown as Anthropic.Beta.BetaTool[],
      tool_choice: { type: 'auto' },
      // Caches the conversation so far, so each turn only pays full price for what's new.
      cache_control: { type: 'ephemeral' },
      messages: messages as Anthropic.Beta.BetaMessageParam[],
    });
    return json(200, {
      content: response.content,
      stop_reason: response.stop_reason,
      remaining: Math.max(0, MONTHLY_LIMIT - (used as number)),
    });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) return json(503, { error: 'busy' });
    if (error instanceof Anthropic.BadRequestError) {
      console.error('coach bad request', error.message);
      return json(400, { error: 'bad_request' });
    }
    if (error instanceof Anthropic.APIError) {
      console.error('coach api error', error.status, error.message);
      return json(502, { error: 'upstream' });
    }
    console.error('coach', error);
    return json(500, { error: 'server' });
  }
});
