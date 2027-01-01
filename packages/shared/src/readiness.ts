import type { Exercise } from './types';
import { deloadWeight, type LoadSuggestion } from './progression';
import type { MuscleRecovery } from './recovery';

/** Each answer, worst to best. */
export type Answer = 1 | 2 | 3;
export interface CheckIn {
  sleep: Answer;
  soreness: Answer;
  energy: Answer;
}

export const CHECK_IN_QUESTIONS: { key: keyof CheckIn; label: string; options: [string, string, string] }[] = [
  { key: 'sleep', label: 'Sleep', options: ['Bad', 'OK', 'Good'] },
  { key: 'soreness', label: 'Soreness', options: ['Very sore', 'A bit', 'None'] },
  { key: 'energy', label: 'Energy', options: ['Low', 'OK', 'High'] },
];

export interface Readiness {
  /** 1–10. */
  score: number;
  level: 'light' | 'steady' | 'go';
  title: string;
  advice: string;
  /** What pulled it down, worst first. */
  reasons: string[];
}

/**
 * How ready someone is to train right now: their three answers, the hours they slept if logged,
 * and whether the muscles in today's session have recovered. Low energy together with a bad night
 * or real soreness is always a light day, whatever the average says.
 */
export function readiness(a: CheckIn, ctx: { sleptHours?: number; notReady?: (MuscleRecovery & { share: number })[] } = {}): Readiness {
  const part = (x: Answer) => (x - 1) / 2;
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const slept = ctx.sleptHours && ctx.sleptHours > 0 ? ctx.sleptHours : undefined;
  const sleep = slept === undefined ? part(a.sleep) : (part(a.sleep) + clamp((slept - 5) / 2.5)) / 2;
  // Furthest from recovered first: that's the one worth naming.
  const tired = [...(ctx.notReady ?? [])].sort((x, y) => y.daysLeft - x.daysLeft || y.share - x.share);
  const muscles = clamp(1 - tired.reduce((t, m) => t + (m.share / 100) * (m.status === 'tired' ? 1 : 0.5), 0));
  let score = Math.round(1 + 9 * (0.35 * part(a.energy) + 0.25 * part(a.soreness) + 0.25 * sleep + 0.15 * muscles));
  if (a.energy === 1 && (a.sleep === 1 || a.soreness === 1)) score = Math.min(score, 4);

  const reasons = [
    a.energy === 1 && 'Low energy',
    a.soreness === 1 && 'Very sore',
    slept !== undefined && slept < 6 ? `Only ${slept} h of sleep` : a.sleep === 1 && 'A bad night',
    tired.length > 0 && `${tired.slice(0, 2).map((m, i) => (i ? m.label.toLowerCase() : m.label)).join(' and ')} still recovering`,
  ].filter(Boolean) as string[];

  if (score <= 4) return { score, level: 'light', title: 'Take it lighter today', advice: 'A lighter session still counts, and leaves room to recover.', reasons };
  if (score <= 6) return { score, level: 'steady', title: 'OK to train', advice: 'Do your plan, and stop each set with a rep or two left.', reasons };
  return { score, level: 'go', title: 'Ready to go', advice: 'A good day to push for an extra rep or a little more weight.', reasons };
}

/** The same session, easier: a set fewer of everything with more than two. The player takes the weight down. */
export function lightenSession(exercises: Exercise[]): { exercises: Exercise[]; changes: string[] } {
  let trimmed = 0;
  const out = exercises.map((e) => {
    const sets = e.sets ?? 3;
    if (e.category === 'cardio' || sets <= 2) return e;
    trimmed++;
    return { ...e, sets: sets - 1 };
  });
  const changes = ['About 10% less weight than last time'];
  if (trimmed) changes.push(`One set fewer on ${trimmed === 1 ? 'one exercise' : `${trimmed} exercises`}`);
  return { exercises: out, changes };
}

/** Next load for a light day: about 10% under last time, for the reps already managed there. */
export function lighterLoad(s: LoadSuggestion, equipment: string): LoadSuggestion {
  const lighter = s.previous.weightKg > 0 ? deloadWeight(s.previous.weightKg, equipment) : null;
  return { ...s, action: 'light', weightKg: lighter ?? s.previous.weightKg, targetReps: Math.min(...s.previous.reps) };
}
