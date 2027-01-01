import { describe, expect, it } from 'vitest';
import { achievements, nextUp, type AchievementInput } from './achievements';
import { addDaysISO } from './calc';
import { findExercise } from './data/exercises';
import type { WorkoutLogEntry } from './types';

const base: AchievementInput = { workouts: [], food: [], sleep: [], steps: [], weights: [], profileWeightKg: 80 };
let n = 0;
const log = (date: string, lifts: Record<string, [number, number][]> = {}, extra: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry => ({
  id: `w${n++}`, date, workoutName: 'X', durationMin: 40,
  exerciseLogs: Object.entries(lifts).map(([id, s]) => ({ exerciseId: id, exerciseName: id, sets: s.map(([weightKg, reps]) => ({ weightKg, reps })) })), ...extra,
});
const run = (input: Partial<AchievementInput>) => {
  const all = achievements({ ...base, ...input });
  return { all, on: (id: string) => all.find((a) => a.id === id)!.earnedOn, of: (id: string) => all.find((a) => a.id === id)! };
};
const MON = '2026-10-05';

describe('achievements', () => {
  it('nothing for nothing, and every id and title is its own', () => {
    const { all } = run({});
    expect(all.every((a) => a.earnedOn === null && a.progress === 0)).toBe(true);
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    expect(new Set(all.map((a) => a.title)).size).toBe(all.length);
    expect(new Set(all.map((a) => a.emoji)).size).toBe(all.length);
  });
  it('counts workouts, dated to the one that did it, whatever order they arrive in', () => {
    const workouts = Array.from({ length: 12 }, (_, i) => log(addDaysISO(MON, i), { 'bench-press': [[40, 8]] }));
    const r = run({ workouts: [...workouts].reverse() });
    expect(r.on('workouts-1')).toBe(MON);
    expect(r.on('workouts-10')).toBe(addDaysISO(MON, 9));
    expect(r.of('workouts-50')).toMatchObject({ earnedOn: null, progressText: '12 of 50 workouts' });
  });
  it('a walk isn’t a workout; a run is', () => {
    expect(run({ workouts: [log(MON, {}, { exerciseLogs: undefined, cardio: [{ activity: 'walk', durationMin: 30, distanceKm: 3 }] })] }).on('workouts-1')).toBeNull();
    const r = run({ workouts: [log(MON, {}, { exerciseLogs: undefined, cardio: [{ activity: 'run', durationMin: 30, distanceKm: 5.1 }] })] });
    expect([r.on('workouts-1'), r.on('run-5'), r.on('run-10')]).toEqual([MON, MON, null]);
  });
  it('weeks in a row need two sessions each, and a missed week starts again', () => {
    const twice = (w: number) => [log(addDaysISO(MON, w * 7)), log(addDaysISO(MON, w * 7 + 3))];
    expect(run({ workouts: [0, 1, 2, 3].flatMap(twice) }).on('weeks-4')).toBe(addDaysISO(MON, 24));
    expect(run({ workouts: [0, 1, 3, 4].flatMap(twice) }).of('weeks-4').progressText).toBe('2 of 4 weeks');
    expect(run({ workouts: [0, 1, 2, 3].map((w) => log(addDaysISO(MON, w * 7))) }).of('weeks-4').progress).toBe(0);
  });
  it('bodyweight lifts go by the weight on the day', () => {
    const weights = [{ date: MON, weightKg: 90 }, { date: addDaysISO(MON, 60), weightKg: 80 }];
    const r = run({ weights, workouts: [log(addDaysISO(MON, 1), { 'bench-press': [[85, 3]] })] });
    expect(r.on('bench-1')).toBeNull(); // 85 at 90 kg, even though they weigh 80 now
    expect(r.of('bench-1').progressText).toBe('0.94 of 1 × bodyweight');
    expect(run({ weights, workouts: [log(addDaysISO(MON, 61), { 'bench-press': [[80, 1]] })] }).on('bench-1')).toBe(addDaysISO(MON, 61));
  });
  it('heavier than ever needs something to beat; warm-ups and assisted reps don’t count', () => {
    expect(run({ workouts: [log(MON, { squat: [[60, 5]] })] }).on('heavier-1')).toBeNull();
    expect(run({ workouts: [log(MON, { squat: [[60, 5]] }), log(addDaysISO(MON, 7), { squat: [[62.5, 5]] })] }).on('heavier-1')).toBe(addDaysISO(MON, 7));
    expect(run({ workouts: [log(MON, { 'assisted-pull-up': [[20, 10]], 'negative-pull-up': [[0, 5]] })] }).on('pull-up-1')).toBeNull();
    const warm = log(MON); warm.exerciseLogs = [{ exerciseId: 'pull-up', exerciseName: 'p', sets: [{ weightKg: 0, reps: 3, kind: 'warmup' }] }];
    expect(run({ workouts: [warm] }).on('pull-up-1')).toBeNull();
    expect(run({ workouts: [log(MON, { 'chin-up': [[0, 1]] })] }).on('pull-up-1')).toBe(MON);
  });
  it('habits', () => {
    const d = Array.from({ length: 30 }, (_, i) => addDaysISO(MON, i));
    const r = run({
      food: d.slice(0, 7).map((date) => ({ id: date, date, meal: 'lunch' as const, name: 'x', quantity: 2, calories: 500, proteinG: 64, carbsG: 0, fatG: 0, source: 'manual' as const, loggedAt: '' })),
      sleep: d.map((date, i) => ({ date, hours: i ? 7.5 : 6 })), steps: d.slice(0, 20).map((date) => ({ date, steps: 10_000 })),
    });
    expect(r.on('protein-7')).toBe(d[6]); // 128 g is 1.6 × 80
    expect(r.of('sleep-30').progressText).toBe('29 of 30 nights');
    expect(r.on('steps-20')).toBe(d[19]);
  });
  it('never reads as finished before it is', () => {
    const r = run({ workouts: [log(MON, {}, { cardio: [{ activity: 'run', durationMin: 30, distanceKm: 4.99 }] })] }).of('run-5');
    expect(r).toMatchObject({ earnedOn: null, progressText: '4.9 of 5 km' });
    expect(r.progress).toBeLessThan(1);
  });
  it('taking back a mistyped set takes back what it earned', () => {
    const typo = log(MON, { deadlift: [[1000, 1]] });
    expect(run({ workouts: [typo] }).on('deadlift-2')).toBe(MON);
    expect(run({ workouts: [log(MON, { deadlift: [[100, 1]] })] }).on('deadlift-2')).toBeNull();
  });
  it('next up: the closest, one per group', () => {
    const r = run({ workouts: Array.from({ length: 9 }, (_, i) => log(addDaysISO(MON, i * 7), { 'push-up': [[0, 15]] })) });
    const next = nextUp(r.all);
    expect(next[0].id).toBe('workouts-10');
    expect(new Set(next.map((a) => a.group)).size).toBe(next.length);
  });
  it('the exercises it looks for exist', () => {
    for (const id of ['bench-press', 'squat', 'deadlift', 'sumo-deadlift', 'pull-up', 'chin-up', 'push-up', 'pistol-squat', 'muscle-up', 'l-sit', 'freestanding-handstand']) expect(findExercise(id), id).toBeTruthy();
    for (const id of ['l-sit', 'freestanding-handstand']) expect(findExercise(id)!.reps).toMatch(/s/);
  });
  it('years of logs are quick to go through', () => {
    const workouts = Array.from({ length: 1500 }, (_, i) => log(addDaysISO('2020-01-01', i), { squat: [[80, 5], [80, 5]], 'bench-press': [[60, 8]] }));
    const start = performance.now();
    run({ workouts });
    expect(performance.now() - start).toBeLessThan(400);
  });
});
