import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from './data/exercises';
import { cooldownRoutine, moveSeconds, warmupRoutine } from './warmupRoutine';

const ex = (id: string, sets = 3) => ({ ...EXERCISE_LIBRARY.find((e) => e.id === id)!, sets });

describe('warmupRoutine', () => {
  it('starts with easy cardio, then moves for the muscles trained', () => {
    const r = warmupRoutine([ex('bench-press', 4), ex('ohp'), ex('tricep-pushdown')])!;
    expect(r.moves[0].id).toBe('easy-cardio');
    expect(r.moves).toHaveLength(5);
    // An upper-body push day: nothing just for the legs.
    expect(r.moves.slice(1).every((m) => m.targets.some((t) => ['chest', 'shoulders', 'triceps', 'upper_back'].includes(t)))).toBe(true);
    expect(r.focus).toBe('Triceps, shoulders and chest'); // by share: the pushdowns and presses make it a triceps day
  });

  it('a leg day warms the legs and hips', () => {
    const r = warmupRoutine([ex('squat', 4), ex('rdl'), ex('leg-curl')])!;
    const ids = r.moves.map((m) => m.id);
    expect(ids).not.toContain('arm-circles');
    expect(r.moves.slice(1).every((m) => m.targets.some((t) => ['quads', 'glutes', 'hamstrings', 'lower_back', 'calves'].includes(t)))).toBe(true);
  });

  it('spreads out rather than repeating one spot', () => {
    const r = warmupRoutine([ex('squat', 4), ex('rdl')])!;
    expect(new Set(r.moves.map((m) => m.id)).size).toBe(r.moves.length);
  });

  it('says why: a heavy first lift', () => {
    expect(warmupRoutine([ex('squat')])!.reason).toBe('You start with Barbell Back Squat. Warm muscles and joints take heavy weight better.');
    expect(warmupRoutine([ex('barbell-curl')])!.reason).toMatch(/^Gets the biceps/);
  });

  it('a cardio-only session warms up the legs', () => {
    const r = warmupRoutine([ex('running', 1)])!;
    expect(r.focus).toBe('Quads, hamstrings and glutes');
    expect(r.reason).toBe('Loosens the hips and legs before the miles.');
  });

  it('takes a few minutes, and nothing for nothing', () => {
    const r = warmupRoutine([ex('bench-press')])!;
    expect(r.minutes).toBeGreaterThanOrEqual(4);
    expect(r.minutes).toBeLessThanOrEqual(8);
    expect(moveSeconds({ id: 'x', name: 'x', cue: '', targets: [], reps: 10, perSide: true })).toBe(60);
    expect(warmupRoutine([])).toBeNull();
  });
});

describe('cooldownRoutine', () => {
  it('static holds for the muscles trained, then breathing', () => {
    const r = cooldownRoutine([ex('squat', 4), ex('rdl'), ex('leg-curl')])!;
    expect(r.moves.at(-1)!.id).toBe('breathing');
    expect(r.moves.slice(0, -1).every((m) => m.seconds && m.targets.some((t) => ['quads', 'glutes', 'hamstrings', 'lower_back', 'calves'].includes(t)))).toBe(true);
    expect(r.moves.map((m) => m.id)).not.toContain('doorway-chest-stretch');
  });
  it('an upper day stretches the upper body', () => {
    const r = cooldownRoutine([ex('bench-press', 4), ex('ohp'), ex('tricep-pushdown')])!;
    expect(r.moves.map((m) => m.id)).toEqual(expect.arrayContaining(['doorway-chest-stretch', 'overhead-triceps']));
    expect(r.minutes).toBeGreaterThanOrEqual(4);
    expect(r.minutes).toBeLessThanOrEqual(8);
  });
  it('a held stretch per side takes twice its time', () => {
    expect(moveSeconds({ id: 'x', name: 'x', cue: '', targets: [], seconds: 30, perSide: true })).toBe(60);
  });
});
