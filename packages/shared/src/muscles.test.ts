import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from './data/exercises';
import { EXERCISE_MUSCLES, MUSCLES, defaultRestSec, exercisesForMuscle, formatRest, muscleShare, musclesFor } from './muscles';
import type { Exercise } from './types';

const ex = (id: string) => EXERCISE_LIBRARY.find((e) => e.id === id)!;

describe('muscle map', () => {
  it('covers every non-cardio exercise in the library, and nothing else', () => {
    const lifts = EXERCISE_LIBRARY.filter((e) => e.category !== 'cardio').map((e) => e.id).sort();
    expect(Object.keys(EXERCISE_MUSCLES).sort()).toEqual(lifts);
  });

  it('gives every exercise at least one primary muscle, never the same muscle twice', () => {
    for (const [id, t] of Object.entries(EXERCISE_MUSCLES)) {
      expect(t.primary.length, id).toBeGreaterThan(0);
      const all = [...t.primary, ...t.secondary];
      expect(new Set(all).size, id).toBe(all.length);
      for (const muscle of all) expect(MUSCLES, id).toContain(muscle);
    }
  });

  it('every muscle has a main exercise, and a filter always has at least three to offer', () => {
    for (const muscle of MUSCLES) {
      const main = exercisesForMuscle(muscle, EXERCISE_LIBRARY);
      const helpers = exercisesForMuscle(muscle, EXERCISE_LIBRARY, undefined, [], 'secondary');
      expect(main.length, muscle).toBeGreaterThanOrEqual(1);
      expect(main.length + helpers.length, muscle).toBeGreaterThanOrEqual(3);
      expect(main.some((e) => helpers.includes(e)), muscle).toBe(false);
    }
  });

  it('cardio is not counted as muscle work', () => {
    expect(musclesFor(ex('running'))).toBeNull();
  });

  it('an exercise it doesn’t know falls back to its category', () => {
    expect(musclesFor({ id: 'my-custom-row', category: 'back' })?.primary).toEqual(['lats', 'upper_back']);
  });
});

describe('muscleShare', () => {
  it('splits a set between primary and secondary muscles, primary counting double', () => {
    // Bench: chest primary; shoulders, triceps secondary → 2/4, 1/4, 1/4.
    expect(muscleShare([{ exercise: ex('bench-press'), sets: 4 }])).toEqual([
      { muscle: 'chest', percent: 50, sets: 2 },
      { muscle: 'shoulders', percent: 25, sets: 1 },
      { muscle: 'triceps', percent: 25, sets: 1 },
    ]);
  });

  it('weights exercises by their number of sets', () => {
    const share = muscleShare([{ exercise: ex('barbell-curl'), sets: 3 }, { exercise: ex('tricep-pushdown'), sets: 1 }]);
    // Curl: biceps 2/3, forearms 1/3 per set → 2 + 1 over 3 sets; pushdown: 1 set triceps.
    expect(share).toEqual([
      { muscle: 'biceps', percent: 50, sets: 2 },
      { muscle: 'triceps', percent: 25, sets: 1 }, // ties in body order: triceps comes before forearms
      { muscle: 'forearms', percent: 25, sets: 1 },
    ]);
  });

  it('always adds up to exactly 100', () => {
    const day = ['squat', 'bench-press', 'barbell-row', 'plank', 'deadlift', 'ohp', 'pull-up'].map((id, i) => ({ exercise: ex(id), sets: 3 + (i % 2) }));
    expect(muscleShare(day).reduce((s, r) => s + r.percent, 0)).toBe(100);
  });

  it('leaves out cardio and empty exercises, and is empty for a day of neither', () => {
    expect(muscleShare([{ exercise: ex('running'), sets: 1 }, { exercise: ex('squat'), sets: 0 }])).toEqual([]);
  });

  it('lists the biggest share first', () => {
    const share = muscleShare([{ exercise: ex('squat'), sets: 4 }, { exercise: ex('calf-raise'), sets: 1 }]);
    const percents = share.map((s) => s.percent);
    expect(percents).toEqual([...percents].sort((a, b) => b - a));
  });
});

describe('exercisesForMuscle', () => {
  it('lists exercises whose main target is that muscle', () => {
    const quads = exercisesForMuscle('quads', EXERCISE_LIBRARY).map((e) => e.id);
    expect(quads).toEqual(expect.arrayContaining(['squat', 'leg-press', 'leg-extension', 'front-squat']));
    expect(quads).not.toContain('calf-raise');
    expect(quads).not.toContain('leg-curl');
  });

  it('when swapping, puts the same movement first and different equipment before the same', () => {
    const list = exercisesForMuscle('quads', EXERCISE_LIBRARY, ex('squat')).map((e) => e.id);
    const squats = ['goblet-squat', 'leg-press', 'front-squat', 'hack-squat', 'smith-squat']; // the squat pattern
    expect(list.slice(0, squats.length).sort()).toEqual([...squats].sort());
    expect(list.indexOf('goblet-squat')).toBeLessThan(list.indexOf('front-squat')); // barbell, like the squat, last
    expect(list).not.toContain('squat');
  });

  it('never offers a timed hold for a rep-counted lift, or the reverse', () => {
    expect(exercisesForMuscle('abs', EXERCISE_LIBRARY, ex('cable-crunch')).map((e) => e.id)).not.toContain('plank');
    expect(exercisesForMuscle('abs', EXERCISE_LIBRARY, ex('plank')).every((e) => /s\b/.test(e.reps ?? '') || !e.reps)).toBe(true);
  });

  it('can leave out what is already in the session', () => {
    expect(exercisesForMuscle('chest', EXERCISE_LIBRARY, undefined, ['bench-press']).map((e) => e.id)).not.toContain('bench-press');
  });

  it('with no muscle chosen, lists every lift but no cardio', () => {
    const all = exercisesForMuscle(null, EXERCISE_LIBRARY);
    expect(all.some((e) => e.category === 'cardio')).toBe(false);
    expect(all.length).toBe(EXERCISE_LIBRARY.filter((e) => e.category !== 'cardio').length);
  });
});

describe('rest', () => {
  const at = (reps: string, category: Exercise['category'] = 'chest') => defaultRestSec({ reps, category });
  it('rests longer for heavy low-rep work', () => {
    expect(at('3-5')).toBe(180);
    expect(at('6-10')).toBe(120);
    expect(at('8-12')).toBe(120);
    expect(at('10-15')).toBe(90);
    expect(at('15-20')).toBe(60);
    expect(at('30-60s', 'core')).toBe(45);
  });
  it('formats rest the way people say it', () => {
    expect([45, 60, 90, 120, 150].map(formatRest)).toEqual(['45 s', '1 min', '1:30', '2 min', '2:30']);
  });
});
