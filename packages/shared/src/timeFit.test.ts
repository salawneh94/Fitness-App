import { describe, expect, it } from 'vitest';
import { estimateMinutes, fitToTime, foldMainLifts, warmupSets } from './timeFit';
import { EXERCISE_LIBRARY } from './data/exercises';
import type { Exercise } from './types';

const ex = (id: string, extra: Partial<Exercise> = {}): Exercise => ({ ...EXERCISE_LIBRARY.find((e) => e.id === id)!, ...extra });
// Bench 4 × 6-10 and OHP 4 × 6-10 (2 min rest), lateral raise 3 × 12-15 and pushdown 3 × 10-15 (1:30).
const PUSH = [ex('bench-press'), ex('ohp', { sets: 4, reps: '6-10' }), ex('lateral-raise'), ex('tricep-pushdown')];

describe('estimateMinutes', () => {
  it('adds up sets, rests between them and moving between exercises', () => {
    // bench 600 s + OHP 600 s + raises 375 s + pushdowns 375 s
    expect(estimateMinutes(PUSH)).toBe(33);
  });
  it('uses a plan’s own rest and a cardio block’s stated length', () => {
    expect(estimateMinutes([ex('bench-press', { restSec: 60 })])).toBe(7);
    expect(estimateMinutes([ex('running')])).toBe(30);
  });
});

describe('fitToTime', () => {
  it('leaves a session that already fits alone', () => {
    const f = fitToTime(PUSH, 45);
    expect(f).toMatchObject({ changes: [], fits: true, minutes: 33 });
    expect(f.exercises).toEqual(PUSH);
  });

  it('cuts rests first, then accessory sets', () => {
    const f = fitToTime(PUSH, 25);
    expect(f.changes).toEqual([
      'Shorter rests on Barbell Bench Press, Overhead Press, Dumbbell Lateral Raise and Tricep Pushdown',
      'Dumbbell Lateral Raise: 3 → 2 sets',
      'Tricep Pushdown: 3 → 2 sets',
    ]);
    expect(f.exercises.map((e) => [e.id, e.sets, e.restSec])).toEqual([
      ['bench-press', 4, 90], ['ohp', 4, 90], ['lateral-raise', 2, 75], ['tricep-pushdown', 2, 75],
    ]);
    expect(f).toMatchObject({ minutes: 25, fits: true });
  });

  it('drops accessories before touching the main lifts, then trims those from the end', () => {
    const f = fitToTime(PUSH, 15);
    expect(f.exercises.map((e) => `${e.id}×${e.sets}`)).toEqual(['bench-press×4', 'ohp×3']);
    // Only what changed in the end: no word of the raises' sets, since the raises are skipped.
    expect(f.changes).toEqual([
      'Shorter rests on Barbell Bench Press and Overhead Press',
      'Overhead Press: 4 → 3 sets',
      'Skip Dumbbell Lateral Raise',
      'Skip Tricep Pushdown',
    ]);
    expect(f.fits).toBe(true);
  });

  it('never drops the first exercise, and says when it still runs over', () => {
    const f = fitToTime(PUSH, 3);
    expect(f.exercises.map((e) => e.id)).toEqual(['bench-press']);
    expect(f.exercises[0].sets).toBe(2);
    expect(f.fits).toBe(false);
  });

  it('doesn’t change the plan it was given', () => {
    fitToTime(PUSH, 10);
    expect(PUSH[0].sets).toBe(4);
    expect(PUSH).toHaveLength(4);
  });
});

describe('warmupSets', () => {
  it('works up from the empty bar on a barbell lift', () => {
    expect(warmupSets(ex('bench-press'), 55)).toEqual([{ weightKg: 20, reps: 10 }, { weightKg: 27.5, reps: 5 }, { weightKg: 37.5, reps: 3 }]);
  });
  it('adds a heavy single when the working weight is 100 kg or more', () => {
    expect(warmupSets(ex('squat'), 140)).toEqual([
      { weightKg: 20, reps: 10 }, { weightKg: 70, reps: 5 }, { weightKg: 97.5, reps: 3 }, { weightKg: 117.5, reps: 1 },
    ]);
  });
  it('uses half and three quarters on dumbbells, in loadable steps', () => {
    expect(warmupSets(ex('incline-db-press'), 30)).toEqual([{ weightKg: 14, reps: 8 }, { weightKg: 22, reps: 4 }]);
  });
  it('skips light work, bodyweight moves and isolation exercises', () => {
    expect(warmupSets(ex('bench-press'), 35)).toEqual([]);
    expect(warmupSets(ex('push-up'), 0)).toEqual([]);
    expect(warmupSets(ex('lateral-raise'), 12)).toEqual([]);
  });
  it('leaves out a step that would repeat a weight', () => {
    // 45 kg: half is 22.5, barely over the bar; 70% is 31.5 → 30.
    expect(warmupSets(ex('bench-press'), 45).map((s) => s.weightKg)).toEqual([20, 22.5, 30]);
  });
});

describe('foldMainLifts', () => {
  const LEGS = [ex('squat'), ex('rdl'), ex('leg-extension'), ex('calf-raise')];
  it('adds the missed session’s main lifts after the day’s own, before its accessories', () => {
    const { exercises, added } = foldMainLifts(PUSH, LEGS);
    expect(added.map((e) => e.id)).toEqual(['squat', 'rdl']);
    expect(exercises.map((e) => e.id)).toEqual(['bench-press', 'ohp', 'squat', 'rdl', 'lateral-raise', 'tricep-pushdown']);
  });
  it('at no more than three sets each', () => {
    expect(foldMainLifts(PUSH, LEGS).added.map((e) => e.sets)).toEqual([3, 3]);
  });
  it('never doubles a movement the day already has', () => {
    const { added } = foldMainLifts([ex('front-squat'), ex('leg-curl')], LEGS);
    expect(added.map((e) => e.id)).toEqual(['rdl']);
  });
  it('adds nothing when there is nothing new', () => {
    expect(foldMainLifts(LEGS, [ex('lateral-raise')]).added).toEqual([]);
  });
});
