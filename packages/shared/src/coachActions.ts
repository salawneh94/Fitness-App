import type { Exercise, ScheduledWorkout, Weekday } from './types';
import { findExercise } from './data/exercises';
import { fitToTime } from './timeFit';
import { formatRest } from './muscles';

/** A change the coach proposed, checked and ready for the person to confirm. */
export type CoachAction =
  | { tool: 'swap_exercise'; day: Weekday; fromId: string; toId: string; reason: string }
  | { tool: 'add_exercise'; day: Weekday; exerciseId: string; sets: number; reps: string; reason: string }
  | { tool: 'remove_exercise'; day: Weekday; exerciseId: string; reason: string }
  | { tool: 'edit_exercise'; day: Weekday; exerciseId: string; sets: number | null; reps: string | null; restSec: number | null; reason: string }
  | { tool: 'shorten_session'; day: Weekday; minutes: number; reason: string };

export const COACH_ACTION_NAMES = ['swap_exercise', 'add_exercise', 'remove_exercise', 'edit_exercise', 'shorten_session'] as const;

const DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES: Record<Weekday, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const REPS = /^\d{1,3}(-\d{1,3})?$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const int = (v: unknown, lo: number, hi: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : null);

/**
 * A tool call from the model, checked before it's shown — schema-valid isn't the same as sensible:
 * the day must be a real day, exercise ids must be in the library, numbers in range. Null if not.
 */
export function parseCoachAction(name: string, input: unknown): CoachAction | null {
  const i = (input ?? {}) as Record<string, unknown>;
  const day = DAYS.find((d) => d === i.day);
  const reason = str(i.reason).slice(0, 200);
  if (!day) return null;
  switch (name) {
    case 'swap_exercise': {
      const fromId = str(i.from_exercise_id);
      const toId = str(i.to_exercise_id);
      return findExercise(toId) && fromId && fromId !== toId ? { tool: name, day, fromId, toId, reason } : null;
    }
    case 'add_exercise': {
      const exerciseId = str(i.exercise_id);
      const sets = int(i.sets, 1, 6);
      const reps = str(i.reps);
      return findExercise(exerciseId) && sets && REPS.test(reps) ? { tool: name, day, exerciseId, sets, reps, reason } : null;
    }
    case 'remove_exercise': {
      const exerciseId = str(i.exercise_id);
      return exerciseId ? { tool: name, day, exerciseId, reason } : null;
    }
    case 'edit_exercise': {
      const exerciseId = str(i.exercise_id);
      const sets = i.sets == null ? null : int(i.sets, 1, 6);
      const reps = i.reps == null ? null : REPS.test(str(i.reps)) ? str(i.reps) : undefined;
      const restSec = i.rest_sec == null ? null : int(i.rest_sec, 30, 300);
      if (!exerciseId || (i.sets != null && sets === null) || reps === undefined || (i.rest_sec != null && restSec === null)) return null;
      if (sets === null && reps === null && restSec === null) return null;
      return { tool: name, day, exerciseId, sets, reps, restSec, reason };
    }
    case 'shorten_session': {
      const minutes = int(i.minutes, 15, 120);
      return minutes ? { tool: name, day, minutes, reason } : null;
    }
    default:
      return null;
  }
}

const nameOf = (id: string, session?: ScheduledWorkout) => session?.exercises.find((e) => e.id === id)?.name ?? findExercise(id)?.name ?? id;

/** What the confirmation card says. */
export function describeCoachAction(a: CoachAction, schedule: ScheduledWorkout[]): string {
  const s = schedule.find((w) => w.day === a.day);
  const day = DAY_NAMES[a.day];
  switch (a.tool) {
    case 'swap_exercise':
      return `${day}: swap ${nameOf(a.fromId, s)} for ${nameOf(a.toId)}`;
    case 'add_exercise':
      return `${day}: add ${nameOf(a.exerciseId)}, ${a.sets} × ${a.reps}`;
    case 'remove_exercise':
      return `${day}: remove ${nameOf(a.exerciseId, s)}`;
    case 'edit_exercise': {
      const parts = [a.sets !== null && `${a.sets} sets`, a.reps !== null && `${a.reps} reps`, a.restSec !== null && `${formatRest(a.restSec)} rest`].filter(Boolean);
      return `${day}: ${nameOf(a.exerciseId, s)} → ${parts.join(', ')}`;
    }
    case 'shorten_session':
      return `${day}: fit ${s?.name ?? 'the session'} into ${a.minutes} min`;
  }
}

/** Make the change to the plan, or say why it can't be made (the plan may have changed since). */
export function applyCoachAction(a: CoachAction, schedule: ScheduledWorkout[]): { schedule: ScheduledWorkout[] } | { error: string } {
  const session = schedule.find((w) => w.day === a.day);
  if (!session) return { error: `There's no session on ${DAY_NAMES[a.day]} in your plan.` };
  const has = (id: string) => session.exercises.some((e) => e.id === id);
  let exercises: Exercise[];
  switch (a.tool) {
    case 'swap_exercise': {
      if (!has(a.fromId)) return { error: `${nameOf(a.fromId)} isn't in ${DAY_NAMES[a.day]}'s session any more.` };
      if (has(a.toId)) return { error: `${nameOf(a.toId)} is already in that session.` };
      const to = findExercise(a.toId)!;
      exercises = session.exercises.map((e) => (e.id === a.fromId ? { ...to, sets: e.sets ?? to.sets, reps: to.reps ?? e.reps, restSec: e.restSec } : e));
      break;
    }
    case 'add_exercise': {
      if (has(a.exerciseId)) return { error: `${nameOf(a.exerciseId)} is already in that session.` };
      exercises = [...session.exercises, { ...findExercise(a.exerciseId)!, sets: a.sets, reps: a.reps }];
      break;
    }
    case 'remove_exercise': {
      if (!has(a.exerciseId)) return { error: `${nameOf(a.exerciseId)} isn't in ${DAY_NAMES[a.day]}'s session.` };
      if (session.exercises.length === 1) return { error: "That's the only exercise in the session." };
      exercises = session.exercises.filter((e) => e.id !== a.exerciseId);
      break;
    }
    case 'edit_exercise': {
      if (!has(a.exerciseId)) return { error: `${nameOf(a.exerciseId)} isn't in ${DAY_NAMES[a.day]}'s session.` };
      exercises = session.exercises.map((e) =>
        e.id === a.exerciseId ? { ...e, ...(a.sets !== null && { sets: a.sets }), ...(a.reps !== null && { reps: a.reps }), ...(a.restSec !== null && { restSec: a.restSec }) } : e,
      );
      break;
    }
    case 'shorten_session':
      exercises = fitToTime(session.exercises, a.minutes).exercises;
      break;
  }
  return { schedule: schedule.map((w) => (w.id === session.id ? { ...w, exercises } : w)) };
}
