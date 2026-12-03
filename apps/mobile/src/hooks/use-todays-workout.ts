import { useMemo } from 'react';
import type { ScheduledWorkout, Weekday } from '@fittrack/shared';
import { foldMainLifts, todayISO, weekOverview } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';

const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }) as Weekday;
const weekdayName = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' });

export interface TodaysWorkout {
  workout: ScheduledWorkout;
  /** Why it isn't just the schedule: "Moved from Wednesday", "With Squat from Wednesday's Lower". */
  note: string | null;
}

/**
 * What's on today: the scheduled workout, a missed one moved here, or the scheduled one with a
 * missed session's main lifts folded in. A moved session keeps its own name, so logging it marks
 * the missed day made up.
 */
export function useTodaysWorkout(): TodaysWorkout | null {
  const schedule = useAppStore((s) => s.scheduledWorkouts);
  const logs = useAppStore((s) => s.workoutLogs);
  const moves = useAppStore((s) => s.sessionMoves);
  const today = todayISO();
  return useMemo(() => {
    const scheduled = schedule.find((w) => w.day === weekdayOf(today));
    const week = weekOverview(schedule, logs, today, moves);
    const day = week.days.find((d) => d.date === today);
    const missedWorkout = (date: string, name: string) => schedule.find((w) => w.day === weekdayOf(date) && w.name === name);

    if (day?.movedIn) {
      const moved = missedWorkout(day.movedIn.from, day.movedIn.workoutName);
      if (moved && moved.exercises.length > 0) return { workout: moved, note: `Moved from ${weekdayName(day.movedIn.from)}` };
    }
    if (!scheduled || scheduled.exercises.length === 0) return null;

    const fold = week.days.find((d) => d.status === 'moved' && d.movedTo === today && moves.some((m) => m.missedDate === d.date && m.kind === 'folded'));
    if (fold) {
      const missed = missedWorkout(fold.date, fold.workoutName!);
      if (missed) {
        const { exercises, added } = foldMainLifts(scheduled.exercises, missed.exercises);
        if (added.length > 0) {
          return {
            workout: { ...scheduled, exercises },
            note: `With ${added.map((e) => e.name).join(' and ')} from ${weekdayName(fold.date)}'s ${missed.name}`,
          };
        }
      }
    }
    return { workout: scheduled, note: null };
  }, [schedule, logs, moves, today]);
}
