import { describe, expect, it } from 'vitest';
import { findPersonalRecords } from './records';
import { lastPerformance, suggestNextLoad } from './progression';
import { sessionVolume } from './sessionRecap';
import { countedSets, workingSets } from './sets';
import type { WorkoutLogEntry } from './types';
import { EXERCISE_LIBRARY } from './data/exercises';

const squat = EXERCISE_LIBRARY.find((e) => e.id === 'squat')!;
const log = (id: string, date: string, sets: { weightKg: number; reps: number; kind?: 'warmup' | 'drop' }[]): WorkoutLogEntry => ({
  id, date, workoutName: 'Legs', durationMin: 50, exerciseLogs: [{ exerciseId: 'squat', exerciseName: 'Squat', sets }],
});

describe('set kinds', () => {
  const sets = [{ weightKg: 40, reps: 8, kind: 'warmup' as const }, { weightKg: 100, reps: 6 }, { weightKg: 100, reps: 6 }, { weightKg: 70, reps: 10, kind: 'drop' as const }];
  it('warm-ups count for nothing; drop sets count as work, not as working sets', () => {
    expect(countedSets(sets)).toHaveLength(3);
    expect(workingSets(sets)).toHaveLength(2);
    expect(sessionVolume([{ exerciseId: 'squat', exerciseName: 'Squat', sets }], 80)).toBe(100 * 12 + 700);
  });
  it('progression reads the working sets only', () => {
    const history = [log('a', '2026-12-01', sets)];
    expect(lastPerformance(history, 'squat')!.log.sets).toEqual([{ weightKg: 100, reps: 6 }, { weightKg: 100, reps: 6 }]);
    // Both working sets at 6 of 6–10: add a rep — the drop set's 10 doesn't make it "the top of the range".
    expect(suggestNextLoad(lastPerformance(history, 'squat')!, squat, history)?.action).toBe('add_reps');
  });
  it('a heavy warm-up or a high-rep drop set is never a personal best', () => {
    const before = [log('a', '2026-12-01', [{ weightKg: 100, reps: 6 }])];
    const now = [{ exerciseId: 'squat', exerciseName: 'Squat', sets: [{ weightKg: 60, reps: 30, kind: 'drop' as const }, { weightKg: 100, reps: 6 }] }];
    expect(findPersonalRecords(now, before, 'metric')).toEqual([]);
  });
});
