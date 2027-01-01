import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { applyCoachAction, describeCoachAction, parseCoachAction } from '@fittrack/shared';
import { supabase } from './supabase';
import { useAppStore } from '@/store/useAppStore';
import { onSignOut } from '@/store/useAuthStore';

/**
 * Content blocks as the API returns them. The app reads text and tool calls; every other block
 * (thinking, fallback markers) is kept exactly as it came and sent back unchanged — the
 * conversation is append-only, which is what lets the model keep its own reasoning across turns.
 */
export type Block = { type: string; [k: string]: unknown };
export type TextBlock = { type: 'text'; text: string };
export type ToolUseBlock = { type: 'tool_use'; id: string; name: string; input: unknown };
export type Turn = { role: 'user' | 'assistant'; content: Block[] };

export type ActionStatus = { state: 'applied' | 'declined' | 'failed'; note: string };

interface CoachState {
  userId: string | null;
  turns: Turn[];
  /** The app data last sent, so it's only sent again when it changed. */
  lastContext: string | null;
  /** What became of each proposed change, by tool call id. */
  actions: Record<string, ActionStatus>;
  remaining: number | null;
  /** They've said their data may be sent to the AI service. Nothing is sent before that. */
  consented: boolean;
  /** Start over. Changing account takes the permission with it. */
  reset: (userId: string | null) => void;
}

export const useCoach = create<CoachState>()(
  persist(
    (set) => ({
      userId: null,
      turns: [],
      lastContext: null,
      actions: {},
      remaining: null,
      consented: false,
      reset: (userId) =>
        set((s) => ({
          userId,
          turns: [],
          lastContext: null,
          actions: {},
          ...(s.userId !== userId && { remaining: null, consented: false }),
        })),
    }),
    { name: 'coach-conversation', storage: createJSONStorage(() => AsyncStorage), partialize: ({ reset: _r, ...rest }) => rest },
  ),
);

// What was said to the coach is private: it leaves the phone with the account.
onSignOut('after', () => {
  useCoach.setState({ userId: null, turns: [], lastContext: null, actions: {}, remaining: null, consented: false });
});

/** Take the permission back: nothing more is sent, and the conversation goes from this phone. */
export function withdrawConsent() {
  useCoach.setState({ turns: [], lastContext: null, actions: {}, consented: false });
}

/** Longest conversation the server takes (supabase/functions/coach/access.ts). */
export const MAX_TURNS = 120;
/** No room for another message: it's time for a new conversation. */
export const isFull = (turns: Turn[]) => turns.length + 1 > MAX_TURNS;

export const isText = (b: Block): b is Block & TextBlock => b.type === 'text' && typeof b.text === 'string';
export const isToolUse = (b: Block): b is Block & ToolUseBlock => b.type === 'tool_use' && typeof b.id === 'string';

/** The proposals in the coach's last turn that haven't been answered yet. */
function openToolCalls(turns: Turn[]): ToolUseBlock[] {
  const last = turns.at(-1);
  return last?.role === 'assistant' ? last.content.filter(isToolUse) : [];
}

/** Apply or decline one proposed change. Its outcome goes back to the coach with the next message. */
export function answerAction(block: ToolUseBlock, apply: boolean): ActionStatus {
  let status: ActionStatus;
  const action = parseCoachAction(block.name, block.input);
  if (!apply) status = { state: 'declined', note: 'Not applied — the person said no.' };
  else if (!action) status = { state: 'failed', note: "Couldn't apply: the proposal wasn't valid." };
  else {
    const app = useAppStore.getState();
    const result = applyCoachAction(action, app.scheduledWorkouts);
    if ('error' in result) status = { state: 'failed', note: `Couldn't apply: ${result.error}` };
    else {
      app.setScheduledWorkouts(result.schedule);
      status = { state: 'applied', note: `Applied: ${describeCoachAction(action, app.scheduledWorkouts)}.` };
    }
  }
  useCoach.setState((s) => ({ actions: { ...s.actions, [block.id]: status } }));
  return status;
}

export type SendResult = { ok: true } | { ok: false; message: string; full?: boolean };

const FULL: SendResult = { ok: false, full: true, message: 'This chat is full. Start a new one and your message comes with you.' };

/**
 * Send a message: answers to any open proposals first (as the API requires), then the person's
 * app data if it changed since it was last sent, then what they typed.
 */
export async function sendToCoach(text: string, context: string): Promise<SendResult> {
  const s = useCoach.getState();
  if (!s.consented) return { ok: false, message: 'The coach needs your OK to see your data first.' };
  if (isFull(s.turns)) return FULL;
  const content: Block[] = openToolCalls(s.turns).map((t) => ({
    type: 'tool_result',
    tool_use_id: t.id,
    content: s.actions[t.id]?.note ?? 'Not applied — the person moved on without confirming.',
  }));
  if (context !== s.lastContext) content.push({ type: 'text', text: `<app_data>\n${context}\n</app_data>` });
  content.push({ type: 'text', text });
  const turns: Turn[] = [...s.turns, { role: 'user', content }];
  // Shown straight away; taken back out if the coach can't answer, so the history stays valid.
  useCoach.setState({ turns, lastContext: context });

  const { data, error } = await supabase.functions.invoke('coach', { body: { messages: turns } });
  // Signed out, or a new conversation started, while the coach was answering: this reply has no
  // conversation to go in, and putting it back would bring the cleared one with it.
  if (useCoach.getState().turns !== turns) return { ok: true };
  const undo = () => useCoach.setState({ turns: s.turns, lastContext: s.lastContext });
  if (error) {
    undo();
    const status = error instanceof FunctionsHttpError ? (error.context as Response).status : 0;
    if (status === 413) return FULL;
    if (status === 403) return { ok: false, message: "The coach comes with a subscription, and yours isn't showing as active yet. If you've just subscribed, try again in a minute." };
    if (status === 429) return { ok: false, message: "You've used this month's coach messages. They reset on the 1st." };
    if (status === 503) return { ok: false, message: 'The coach is busy right now. Try again in a minute.' };
    if (status === 400) return { ok: false, message: 'Something went wrong with this chat. Try again, or start a new one.' };
    if (status) return { ok: false, message: "The coach isn't working right now. Try again later." };
    return { ok: false, message: "Couldn't reach the coach. Check your connection and try again." };
  }
  const reply = data as { content: Block[]; stop_reason: string; remaining?: number };
  if (reply.stop_reason === 'refusal' || !reply.content?.length) {
    undo();
    return { ok: false, message: "The coach can't help with that one. Try asking another way, or about something else." };
  }
  useCoach.setState({ turns: [...turns, { role: 'assistant', content: reply.content }], remaining: reply.remaining ?? null });
  return { ok: true };
}
