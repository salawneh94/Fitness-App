import type { Exercise, SetEntry } from './types';
import { parseRepRange } from './progression';

export type CalisthenicsArea = 'push' | 'pull' | 'legs' | 'core' | 'skills' | 'conditioning';

export const CALISTHENICS_AREAS: { id: CalisthenicsArea; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs' },
  { id: 'core', label: 'Core' },
  { id: 'skills', label: 'Skills' },
  { id: 'conditioning', label: 'Conditioning' },
];

export interface Progression {
  id: string;
  name: string;
  area: CalisthenicsArea;
  /** Easiest first. Each step is earned by hitting the top of its range on every set. */
  steps: string[];
  /** What to have before starting the chain, when it isn't its own first step. */
  prerequisite?: string;
}

/**
 * Calisthenics is progressed by harder variations, not heavier weights: wall push-up, then incline,
 * knee, full, diamond, archer, one-arm. These are the classic chains, easiest first. Each exercise
 * belongs to at most one chain, so "what's next" always has one answer.
 */
export const PROGRESSIONS: Progression[] = [
  { id: 'push-up', name: 'Push-up', area: 'push',
    steps: ['wall-push-up', 'incline-push-up', 'knee-push-up', 'push-up', 'diamond-push-up', 'archer-push-up', 'pseudo-planche-push-up', 'one-arm-push-up'] },
  { id: 'dip', name: 'Dip', area: 'push', steps: ['bench-dip', 'negative-dip', 'dips', 'straight-bar-dip', 'ring-dip'] },
  { id: 'pull-up', name: 'Pull-up', area: 'pull',
    steps: ['dead-hang', 'scapular-pull-up', 'australian-row', 'negative-pull-up', 'pull-up', 'chest-to-bar-pull-up', 'archer-pull-up'] },
  { id: 'squat', name: 'Single-leg squat', area: 'legs', steps: ['air-squat', 'split-squat', 'assisted-pistol-squat', 'pistol-squat', 'shrimp-squat'] },
  { id: 'leg-raise', name: 'Leg raise', area: 'core', steps: ['hanging-knee-raise', 'hanging-leg-raise', 'toes-to-bar'] },
  { id: 'handstand', name: 'Handstand', area: 'skills',
    steps: ['pike-push-up', 'elevated-pike-push-up', 'wall-handstand-hold', 'wall-handstand-push-up', 'freestanding-handstand'] },
  { id: 'muscle-up', name: 'Muscle-up', area: 'skills', steps: ['negative-muscle-up', 'muscle-up'],
    prerequisite: '8 chest-to-bar pull-ups and 10 straight-bar dips' },
  { id: 'l-sit', name: 'L-sit', area: 'skills', steps: ['tuck-l-sit', 'l-sit'] },
  { id: 'front-lever', name: 'Front lever', area: 'skills', steps: ['tuck-front-lever', 'adv-tuck-front-lever', 'front-lever'] },
  { id: 'planche', name: 'Planche', area: 'skills', steps: ['planche-lean', 'tuck-planche'] },
];

/** Bodyweight work that belongs in a calisthenics routine without being a step in a chain. */
export const CALISTHENICS_EXTRAS: Record<string, CalisthenicsArea> = {
  'deficit-push-up': 'push',
  'chin-up': 'pull',
  'nordic-curl': 'legs',
  'single-leg-calf-raise': 'legs',
  'single-leg-glute-bridge': 'legs',
  'glute-bridge': 'legs',
  plank: 'core',
  'side-plank': 'core',
  'hollow-body-hold': 'core',
  'dragon-flag': 'core',
  'reverse-crunch': 'core',
  superman: 'core',
  burpee: 'conditioning',
  'mountain-climber': 'conditioning',
  'jumping-jack': 'conditioning',
  'jump-squat': 'conditioning',
};

const CHAIN_OF: Record<string, Progression> = Object.fromEntries(PROGRESSIONS.flatMap((p) => p.steps.map((id) => [id, p])));

export function isCalisthenics(exerciseId: string): boolean {
  return exerciseId in CHAIN_OF || exerciseId in CALISTHENICS_EXTRAS;
}

export function calisthenicsArea(exerciseId: string): CalisthenicsArea | null {
  return CHAIN_OF[exerciseId]?.area ?? CALISTHENICS_EXTRAS[exerciseId] ?? null;
}

export interface ProgressionPlace {
  progression: Progression;
  /** 1-based level within the chain. */
  level: number;
  of: number;
  previous: string | null;
  next: string | null;
}

export function progressionOf(exerciseId: string): ProgressionPlace | null {
  const p = CHAIN_OF[exerciseId];
  if (!p) return null;
  const i = p.steps.indexOf(exerciseId);
  return { progression: p, level: i + 1, of: p.steps.length, previous: p.steps[i - 1] ?? null, next: p.steps[i + 1] ?? null };
}

/** "20-45s" → 20–45 seconds; "10-15/leg" and "8-12" → reps. Null for anything else. */
export function targetRange(reps: string | undefined): { min: number; max: number; unit: 'reps' | 'sec' } | null {
  const held = reps?.match(/^(\d+)\s*-\s*(\d+)\s*s(?:\/side)?$/);
  if (held) return { min: Number(held[1]), max: Number(held[2]), unit: 'sec' };
  const r = parseRepRange(reps);
  return r ? { ...r, unit: 'reps' } : null;
}

/** Whether an exercise is a timed hold — logged in seconds, not reps. */
export function isTimedHold(exercise: Pick<Exercise, 'reps'>): boolean {
  return targetRange(exercise.reps)?.unit === 'sec';
}

export interface MoveUp {
  /** The next step in the chain. */
  nextId: string;
  /** What earned it, e.g. "12 reps on every set" or "45 s on every hold". */
  earned: string;
}

/**
 * Has the last session earned the next step? Hitting the top of the range on every set — reps, or
 * seconds for a hold — says the current variation has stopped being hard enough, and the next one
 * in its chain is where progress comes from. (Bodyweight work can't add load the way a barbell
 * can, so this is calisthenics' answer to "add 2.5 kg".) Null when there's no next step or it
 * isn't earned yet.
 */
export function moveUp(exercise: Pick<Exercise, 'id' | 'reps'>, lastSets: Pick<SetEntry, 'reps'>[]): MoveUp | null {
  const place = progressionOf(exercise.id);
  const range = targetRange(exercise.reps);
  if (!place?.next || !range || lastSets.length === 0) return null;
  if (!lastSets.every((s) => s.reps >= range.max)) return null;
  return { nextId: place.next, earned: range.unit === 'sec' ? `${range.max} s on every hold` : `${range.max} reps on every set` };
}
