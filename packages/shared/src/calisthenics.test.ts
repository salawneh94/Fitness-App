import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY, findExercise } from './data/exercises';
import { CALISTHENICS_EXTRAS, PROGRESSIONS, calisthenicsArea, isCalisthenics, isTimedHold, moveUp, progressionOf, targetRange } from './calisthenics';
import { equipmentKind } from './exerciseBrowse';

const ex = (id: string) => findExercise(id)!;
const sets = (...reps: number[]) => reps.map((r) => ({ reps: r }));

describe('progression chains', () => {
  it('only use exercises in the library, each in one chain at most', () => {
    const all = PROGRESSIONS.flatMap((p) => p.steps);
    for (const id of [...all, ...Object.keys(CALISTHENICS_EXTRAS)]) expect(findExercise(id), id).toBeDefined();
    expect(new Set(all).size).toBe(all.length);
    expect(Object.keys(CALISTHENICS_EXTRAS).some((id) => all.includes(id))).toBe(false);
  });

  it('need no gym: bodyweight, bars, rings, a wall or a box', () => {
    for (const p of PROGRESSIONS) for (const id of p.steps) expect(equipmentKind(ex(id).equipment), id).toBe('bodyweight');
  });

  it('know where an exercise sits', () => {
    expect(progressionOf('push-up')).toMatchObject({ level: 4, of: 8, previous: 'knee-push-up', next: 'diamond-push-up' });
    expect(progressionOf('one-arm-push-up')?.next).toBeNull();
    expect(progressionOf('bench-press')).toBeNull();
  });

  it('cover push, pull, legs, core and skills', () => {
    expect(new Set(PROGRESSIONS.map((p) => p.area))).toEqual(new Set(['push', 'pull', 'legs', 'core', 'skills']));
    expect(calisthenicsArea('muscle-up')).toBe('skills');
    expect(calisthenicsArea('burpee')).toBe('conditioning');
    expect(isCalisthenics('bench-press')).toBe(false);
    expect(EXERCISE_LIBRARY.filter((e) => isCalisthenics(e.id)).length).toBeGreaterThanOrEqual(50);
  });
});

describe('targetRange', () => {
  it('reads reps and holds', () => {
    expect(targetRange('8-12')).toEqual({ min: 8, max: 12, unit: 'reps' });
    expect(targetRange('10-15/leg')).toEqual({ min: 10, max: 15, unit: 'reps' });
    expect(targetRange('20-45s')).toEqual({ min: 20, max: 45, unit: 'sec' });
    expect(targetRange('20-40s/side')).toEqual({ min: 20, max: 40, unit: 'sec' });
    expect(isTimedHold(ex('l-sit'))).toBe(true);
    expect(isTimedHold(ex('pull-up'))).toBe(false);
  });
});

describe('moveUp', () => {
  it('the top of the range on every set earns the next variation', () => {
    expect(moveUp(ex('push-up'), sets(20, 20, 21))).toEqual({ nextId: 'diamond-push-up', earned: '20 reps on every set' });
  });
  it('one short set means not yet', () => {
    expect(moveUp(ex('push-up'), sets(20, 20, 17))).toBeNull();
  });
  it('holds are judged in seconds', () => {
    expect(moveUp(ex('tuck-l-sit'), sets(20, 22, 20))).toEqual({ nextId: 'l-sit', earned: '20 s on every hold' });
    expect(moveUp(ex('tuck-l-sit'), sets(20, 15))).toBeNull();
  });
  it('the last step has nowhere to go, and gym lifts aren’t in a chain', () => {
    expect(moveUp(ex('muscle-up'), sets(5, 5, 5))).toBeNull();
    expect(moveUp(ex('bench-press'), sets(10, 10, 10))).toBeNull();
  });
});
