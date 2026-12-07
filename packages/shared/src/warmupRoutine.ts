import type { Exercise } from './types';
import { MUSCLE_LABELS, muscleShare, type Muscle } from './muscles';
import { isMainLift } from './timeFit';

/** One move of a warm-up: done for a time, or for a number of reps. */
export interface WarmupMove {
  id: string;
  name: string;
  /** How to do it, in a line. */
  cue: string;
  /** What it gets moving. */
  targets: Muscle[];
  seconds?: number;
  reps?: number;
  /** Reps are per side ("8 each side"). */
  perSide?: boolean;
}

/** The first few minutes: anything that raises the heart rate. */
const RAISE: WarmupMove = {
  id: 'easy-cardio',
  name: 'Easy cardio',
  cue: 'Bike, rower, brisk walk or jumping jacks — until you’re warm and breathing a little harder.',
  targets: [],
  seconds: 120,
};

/** Dynamic moves, no equipment, each for a few muscles. */
export const WARMUP_MOVES: WarmupMove[] = [
  { id: 'arm-circles', name: 'Arm circles', cue: 'Big slow circles, arms straight. Forwards, then backwards.', targets: ['shoulders', 'chest'], reps: 10, perSide: true },
  { id: 'arm-swings', name: 'Cross-body arm swings', cue: 'Open the arms wide, then hug across the chest. Keep it loose.', targets: ['chest', 'shoulders', 'biceps', 'triceps'], reps: 15 },
  { id: 'scap-push-ups', name: 'Scapular push-ups', cue: 'Plank, arms straight. Let the chest sink between the shoulder blades, then push it away.', targets: ['chest', 'shoulders', 'triceps'], reps: 10 },
  { id: 'wall-slides', name: 'Wall slides', cue: 'Back and arms against a wall; slide the arms up and down without the back arching.', targets: ['shoulders', 'upper_back'], reps: 10 },
  { id: 'reverse-flys', name: 'Arms-only reverse flys', cue: 'Hinge forward, arms hanging; lift them out to the sides and squeeze the shoulder blades.', targets: ['upper_back', 'shoulders', 'lats'], reps: 15 },
  { id: 'open-books', name: 'Open books', cue: 'Lie on your side, knees bent; open the top arm across to the floor behind you, following it with your eyes.', targets: ['upper_back', 'obliques', 'chest', 'lats'], reps: 8, perSide: true },
  { id: 'cat-cow', name: 'Cat–cow', cue: 'On hands and knees, round the back up slowly, then let it sag and lift the chest.', targets: ['lower_back', 'abs', 'upper_back'], reps: 8 },
  { id: 'wrist-circles', name: 'Wrist circles', cue: 'Fingers laced, roll the wrists both ways; then palms flat on the floor, rock gently.', targets: ['forearms', 'biceps'], reps: 10, perSide: true },
  { id: 'inchworms', name: 'Inchworms', cue: 'From standing, walk the hands out to a plank, then walk the feet up to them.', targets: ['hamstrings', 'shoulders', 'abs'], reps: 5 },
  { id: 'dead-bugs', name: 'Dead bugs', cue: 'On your back, arms and knees up; lower the opposite arm and leg slowly, lower back pressed down.', targets: ['abs', 'obliques'], reps: 8, perSide: true },
  { id: 'air-squats', name: 'Bodyweight squats', cue: 'Slow and deep, heels down, chest up. Pause at the bottom.', targets: ['quads', 'glutes'], reps: 10 },
  { id: 'worlds-greatest-stretch', name: 'World’s greatest stretch', cue: 'Long lunge, hand inside the front foot; turn the chest and reach the other arm to the ceiling.', targets: ['glutes', 'quads', 'hamstrings', 'obliques', 'upper_back'], reps: 5, perSide: true },
  { id: 'leg-swings', name: 'Leg swings', cue: 'Holding something steady, swing one leg forward and back, then side to side.', targets: ['hamstrings', 'glutes', 'quads'], reps: 10, perSide: true },
  { id: 'glute-bridges', name: 'Glute bridges', cue: 'On your back, knees bent; drive through the heels and squeeze the glutes at the top.', targets: ['glutes', 'hamstrings', 'lower_back'], reps: 12 },
  { id: 'reverse-lunges', name: 'Reverse lunges', cue: 'Step back into a lunge, back knee just off the floor, and drive up through the front heel.', targets: ['quads', 'glutes', 'hamstrings'], reps: 6, perSide: true },
  { id: 'ankle-rocks', name: 'Ankle rocks', cue: 'Half-kneeling, drive the front knee forward over the toes, heel staying down.', targets: ['calves'], reps: 10, perSide: true },
];

export interface WarmupRoutine {
  moves: WarmupMove[];
  /** Roughly how long it takes. */
  minutes: number;
  /** What it's aimed at: "Chest, shoulders and triceps". */
  focus: string;
  /** Why it's worth the few minutes today. */
  reason: string;
}

/** The moves that best cover the weighted muscles, each pick discounting what it covered. */
function pickMoves(library: WarmupMove[], weight: Map<Muscle, number>, count: number): WarmupMove[] {
  const w = new Map(weight);
  const moves: WarmupMove[] = [];
  const pool = [...library];
  while (moves.length < count && pool.length) {
    const scored = pool.map((m) => ({ m, s: m.targets.reduce((t, x) => t + (w.get(x) ?? 0), 0) / Math.sqrt(m.targets.length) }));
    scored.sort((a, b) => b.s - a.s || a.m.id.localeCompare(b.m.id));
    const best = scored[0];
    if (best.s <= 0) break;
    moves.push(best.m);
    pool.splice(pool.indexOf(best.m), 1);
    // What's been covered counts for less next time round, so the moves spread out.
    for (const x of best.m.targets) if (w.has(x)) w.set(x, w.get(x)! * 0.35);
  }
  return moves;
}

/** Seconds a move takes: its time, or its reps at about three seconds each. */
export function moveSeconds(m: WarmupMove): number {
  return (m.seconds ?? (m.reps ?? 0) * 3) * (m.perSide ? 2 : 1);
}

const LEGS: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves'];

/**
 * A short warm-up for a session: easy cardio, then the dynamic moves that best cover the muscles
 * the session trains — weighted by how much of the session each one is — picked so they don't all
 * hit the same spot. A cardio-only session warms up the legs. Null for an empty session.
 *
 * Not the ramp-up sets: those come after, on the first lift, and the player already shows them.
 */
export function warmupRoutine(exercises: Pick<Exercise, 'id' | 'name' | 'category' | 'sets'>[], count = 4): WarmupRoutine | null {
  if (exercises.length === 0) return null;
  const share = muscleShare(exercises.map((e) => ({ exercise: e, sets: e.sets ?? 3 })));
  const weight = new Map<Muscle, number>(
    share.length ? share.map((s) => [s.muscle, s.percent]) : LEGS.map((m) => [m, 25]),
  );

  const moves = pickMoves(WARMUP_MOVES, weight, count);

  const all = [RAISE, ...moves];
  const top = (share.length ? share.map((s) => s.muscle) : LEGS).slice(0, 3).map((m) => MUSCLE_LABELS[m]);
  const focus = top.length > 1 ? `${top.slice(0, -1).join(', ')} and ${top.at(-1)!.toLowerCase()}` : top[0];
  const firstLift = exercises.find((e) => e.category !== 'cardio' && isMainLift(e));
  const reason = !share.length
    ? 'Loosens the hips and legs before the miles.'
    : firstLift
      ? `You start with ${firstLift.name}. Warm muscles and joints take heavy weight better.`
      : `Gets the ${focus.toLowerCase()} moving before the first set.`;
  return { moves: all, minutes: Math.max(1, Math.round(all.reduce((t, m) => t + moveSeconds(m) + 10, 0) / 60)), focus: focus.charAt(0).toUpperCase() + focus.slice(1).toLowerCase(), reason };
}

/** Static stretches for after: held, not bounced, each for a muscle or two. */
export const STRETCHES: WarmupMove[] = [
  { id: 'doorway-chest-stretch', name: 'Doorway chest stretch', cue: 'Forearm on a door frame at shoulder height; step through until the chest opens. Breathe slowly.', targets: ['chest', 'shoulders'], seconds: 30, perSide: true },
  { id: 'cross-body-shoulder', name: 'Cross-body shoulder stretch', cue: 'Pull one arm across the chest with the other, just above the elbow. Shoulders down.', targets: ['shoulders', 'upper_back'], seconds: 30, perSide: true },
  { id: 'overhead-triceps', name: 'Overhead triceps stretch', cue: 'Hand down between the shoulder blades; ease the elbow back with the other hand.', targets: ['triceps', 'lats'], seconds: 30, perSide: true },
  { id: 'wall-biceps', name: 'Wall biceps stretch', cue: 'Palm flat on a wall behind you at shoulder height, thumb up; turn the body away.', targets: ['biceps', 'forearms', 'chest'], seconds: 30, perSide: true },
  { id: 'wrist-flexor', name: 'Forearm stretch', cue: 'Arm straight, palm up; gently pull the fingers back with the other hand.', targets: ['forearms'], seconds: 20, perSide: true },
  { id: 'childs-pose', name: 'Child’s pose', cue: 'Knees wide, sit back onto the heels and reach the arms long in front. Let the back relax.', targets: ['lats', 'lower_back', 'upper_back'], seconds: 45 },
  { id: 'side-lean', name: 'Standing side bend', cue: 'One arm overhead, lean over to the other side; feel it along the ribs.', targets: ['lats', 'obliques'], seconds: 30, perSide: true },
  { id: 'cobra', name: 'Cobra', cue: 'Lying face down, press the chest up on straight arms, hips staying on the floor.', targets: ['abs', 'lower_back'], seconds: 30 },
  { id: 'knees-to-chest', name: 'Knees to chest', cue: 'On your back, hug both knees in and let the lower back round into the floor.', targets: ['lower_back', 'glutes'], seconds: 30 },
  { id: 'figure-four', name: 'Figure-four stretch', cue: 'On your back, ankle over the opposite knee; pull that thigh towards you.', targets: ['glutes'], seconds: 30, perSide: true },
  { id: 'couch-stretch', name: 'Kneeling hip-flexor stretch', cue: 'Half-kneeling, squeeze the back glute and shift the hips forward. Tall chest.', targets: ['quads', 'glutes'], seconds: 30, perSide: true },
  { id: 'standing-quad', name: 'Standing quad stretch', cue: 'Hold one ankle behind you, knees together, hips pushed slightly forward.', targets: ['quads'], seconds: 30, perSide: true },
  { id: 'seated-hamstring', name: 'Seated hamstring stretch', cue: 'One leg straight, the other foot against its thigh; hinge forward from the hips.', targets: ['hamstrings', 'lower_back'], seconds: 30, perSide: true },
  { id: 'wall-calf', name: 'Wall calf stretch', cue: 'Hands on a wall, one leg back and straight, heel pressed down.', targets: ['calves'], seconds: 30, perSide: true },
];

/**
 * A short cool-down for a session: static stretches for the muscles it trained most, weighted the
 * same way as the warm-up, finishing with a minute of slow breathing. Null for an empty session.
 */
export function cooldownRoutine(exercises: Pick<Exercise, 'id' | 'category' | 'sets'>[], count = 5): WarmupRoutine | null {
  if (exercises.length === 0) return null;
  const share = muscleShare(exercises.map((e) => ({ exercise: e, sets: e.sets ?? 3 })));
  const weight = new Map<Muscle, number>(share.length ? share.map((s) => [s.muscle, s.percent]) : LEGS.map((m) => [m, 25]));
  const breathe: WarmupMove = { id: 'breathing', name: 'Slow breathing', cue: 'Lie flat, one hand on the belly. In for four, out for six. Let the heart rate come down.', targets: [], seconds: 60 };
  const moves = [...pickMoves(STRETCHES, weight, count), breathe];
  const top = (share.length ? share.map((s) => s.muscle) : LEGS).slice(0, 3).map((m) => MUSCLE_LABELS[m].toLowerCase());
  const focus = top.length > 1 ? `${top.slice(0, -1).join(', ')} and ${top.at(-1)}` : top[0];
  return {
    moves,
    minutes: Math.max(1, Math.round(moves.reduce((t, m) => t + moveSeconds(m) + 10, 0) / 60)),
    focus: focus.charAt(0).toUpperCase() + focus.slice(1),
    reason: `Stretches for the ${focus} while they're warm, then a minute to bring the heart rate down.`,
  };
}
