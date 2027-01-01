// Who may use the coach, and what a well-formed conversation looks like. Plain functions with no
// imports, so the shared package's tests can run them.

/** Longest conversation, in turns (the person's and the coach's). The app stops at the same number. */
export const MAX_MESSAGES = 120;

/** A renewal can reach us a little after the old period ends; don't lock anyone out meanwhile. */
const RENEWAL_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * Is this subscription_status row (written only by the RevenueCat webhook) a live subscription?
 * No row means never subscribed. The expiry is checked as well as the flag, in case the event that
 * should have cleared the flag never arrived.
 */
export function isSubscribed(row: { entitlement_active: boolean; expires_at: string | null } | null, now: number): boolean {
  if (!row?.entitlement_active) return false;
  return row.expires_at === null || Date.parse(row.expires_at) + RENEWAL_GRACE_MS > now;
}

/** The history must be the app's own: user and assistant turns only, starting and ending with the person. */
export function checkConversation(messages: unknown): 'ok' | 'bad' | 'too_long' {
  if (!Array.isArray(messages) || messages.length === 0) return 'bad';
  if (messages.length > MAX_MESSAGES) return 'too_long';
  const valid = messages.every((m) => m && (m.role === 'user' || m.role === 'assistant') && (typeof m.content === 'string' || Array.isArray(m.content)));
  return valid && messages[0].role === 'user' && messages[messages.length - 1].role === 'user' ? 'ok' : 'bad';
}
