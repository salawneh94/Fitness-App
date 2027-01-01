import { describe, expect, it } from 'vitest';
import { notReadyFor, readyWhen, recoveryMap } from './recovery';
import { lightenSession, lighterLoad, readiness } from './readiness';
import { lastPerformance, suggestNextLoad } from './progression';
import { compareToLast } from './sessionRecap';
import { findExercise } from './data/exercises';
import type { WorkoutLogEntry } from './types';

const T = '2027-01-06'; // a Wednesday
const log = (date: string, lifts: Record<string, number>, extra: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry => ({
  id: date + Object.keys(lifts), date, workoutName: 'X', durationMin: 50,
  exerciseLogs: Object.entries(lifts).map(([id, n]) => ({ exerciseId: id, exerciseName: id, sets: Array.from({ length: n }, () => ({ weightKg: 60, reps: 8 })) })), ...extra,
});
const on = (map: ReturnType<typeof recoveryMap>, m: string) => map.find((r) => r.muscle === m)!;

describe('recoveryMap', () => {
  it('everything is ready with nothing logged', () => {
    expect(recoveryMap([], [], T).every((r) => r.status === 'ready' && r.percent === 100 && r.lastTrained === null)).toBe(true);
  });
  it('more sets take longer: 3 a day, 8 two, 10 three', () => {
    for (const [sets, days] of [[3, 1], [8, 2], [10, 3]] as const) {
      const d = (back: number) => on(recoveryMap([log(`2027-01-0${6 - back}`, { 'bench-press': sets })], [], T), 'chest').daysLeft;
      expect(d(0), `${sets} sets`).toBe(days);
      expect(d(days), `${sets} sets`).toBe(0);
    }
  });
  it('a helper muscle is tired by half as much, and untrained ones not at all', () => {
    const map = recoveryMap([log(T, { 'bench-press': 8 })], [], T);
    expect(on(map, 'chest').lastTrained).toEqual({ date: T, sets: 8 });
    expect(on(map, 'triceps').lastTrained?.sets).toBe(4);
    expect(on(map, 'triceps').daysLeft).toBeLessThanOrEqual(on(map, 'chest').daysLeft);
    expect(on(map, 'quads').status).toBe('ready');
  });
  it('a three-day full-body week is always recovered in time', () => {
    const day = { squat: 4, 'bench-press': 4, 'barbell-row': 4 };
    const map = recoveryMap([log('2027-01-01', day), log('2027-01-04', day)], [], T);
    expect(map.filter((r) => r.status !== 'ready').map((r) => r.muscle)).toEqual([]);
  });
  it('short nights, a rough session and training it again too soon all stretch it', () => {
    const base = on(recoveryMap([log('2027-01-05', { squat: 5 })], [], T), 'quads').percent;
    expect(on(recoveryMap([log('2027-01-05', { squat: 5 })], [{ date: T, hours: 5 }], T), 'quads').percent).toBeLessThan(base);
    expect(on(recoveryMap([log('2027-01-05', { squat: 5 }, { feel: 1 })], [], T), 'quads').percent).toBeLessThan(base);
    expect(on(recoveryMap([log('2027-01-04', { squat: 8 }), log('2027-01-05', { squat: 8 })], [], T), 'quads').daysLeft)
      .toBeGreaterThan(on(recoveryMap([log('2027-01-05', { squat: 8 })], [], T), 'quads').daysLeft);
  });
  it('warm-ups don’t count, and a long run does, for the legs', () => {
    const warm: WorkoutLogEntry = { ...log(T, {}), exerciseLogs: [{ exerciseId: 'squat', exerciseName: 's', sets: [{ weightKg: 20, reps: 10, kind: 'warmup' }, { weightKg: 40, reps: 5, kind: 'warmup' }] }] };
    expect(on(recoveryMap([warm], [], T), 'quads').status).toBe('ready');
    expect(on(recoveryMap([log(T, {}, { cardio: [{ activity: 'run', durationMin: 60 }] })], [], T), 'calves').status).not.toBe('ready');
  });
  it('says when, and which of today’s muscles aren’t there yet', () => {
    const map = recoveryMap([log(T, { 'bench-press': 10 })], [], T);
    expect(readyWhen(on(map, 'chest'), T)).toBe('ready Saturday');
    expect(readyWhen({ daysLeft: 1 }, T)).toBe('ready tomorrow');
    expect(notReadyFor([findExercise('bench-press')!], map).map((r) => r.muscle)[0]).toBe('chest');
    expect(notReadyFor([findExercise('squat')!], map)).toEqual([]);
  });
});

describe('readiness', () => {
  it('scores from worst to best', () => {
    expect(readiness({ sleep: 3, soreness: 3, energy: 3 })).toMatchObject({ score: 10, level: 'go', reasons: [] });
    expect(readiness({ sleep: 2, soreness: 2, energy: 2 }).level).toBe('steady');
    expect(readiness({ sleep: 1, soreness: 1, energy: 1 }).level).toBe('light');
  });
  it('low energy with a bad night is a light day, whatever the average', () => {
    expect(readiness({ sleep: 1, soreness: 3, energy: 1 })).toMatchObject({ level: 'light', reasons: ['Low energy', 'A bad night'] });
  });
  it('the hours slept and tired muscles count, and are named', () => {
    const map = recoveryMap([log(T, { 'bench-press': 10 })], [], T);
    const r = readiness({ sleep: 2, soreness: 2, energy: 2 }, { sleptHours: 4.5, notReady: notReadyFor([findExercise('bench-press')!], map) });
    expect(r.score).toBeLessThan(readiness({ sleep: 2, soreness: 2, energy: 2 }).score);
    expect(r.reasons).toEqual(['Only 4.5 h of sleep', 'Chest and shoulders still recovering']);
  });
});

describe('a light day', () => {
  const bench = { ...findExercise('bench-press')!, sets: 4, reps: '6-10' };
  const perf = (date: string, kg: number, light = false): WorkoutLogEntry => ({
    id: date, date, workoutName: 'Push', durationMin: 50, exerciseLogs: [{ exerciseId: 'bench-press', exerciseName: 'b', sets: [{ weightKg: kg, reps: 8 }, { weightKg: kg, reps: 7 }] }],
    ...(light && { readiness: { score: 3, sleep: 1, soreness: 2, energy: 1, light: true } }),
  });
  it('a set fewer and about 10% less', () => {
    const l = lightenSession([bench, { ...findExercise('ohp')!, sets: 2 }, findExercise('running')!]);
    expect(l.exercises.map((e) => e.sets)).toEqual([3, 2, findExercise('running')!.sets]);
    expect(l.changes).toEqual(['About 10% less weight than last time', 'One set fewer on one exercise']);
    const logs = [perf('2027-01-01', 80)];
    expect(lighterLoad(suggestNextLoad(lastPerformance(logs, 'bench-press')!, bench, logs)!, 'Barbell')).toMatchObject({ weightKg: 72.5, targetReps: 7, action: 'light' });
  });
  it('doesn’t lower what comes next, or count against the comparison', () => {
    const logs = [perf('2027-01-01', 80), perf('2027-01-04', 72.5, true)];
    expect(suggestNextLoad(lastPerformance(logs, 'bench-press')!, bench, logs)).toMatchObject({ weightKg: 80, action: 'add_reps', sessionsAtWeight: 1 });
    expect(compareToLast({ workoutName: 'Push', date: T, durationMin: 50, exerciseLogs: logs[0].exerciseLogs }, logs, 80)?.lastDate).toBe('2027-01-01');
    expect(compareToLast({ workoutName: 'Push', date: T, durationMin: 50, light: true }, logs, 80)).toBeNull();
  });
  it('is used when it’s all there is', () => expect(lastPerformance([perf('2027-01-04', 72.5, true)], 'bench-press')?.log.sets[0].weightKg).toBe(72.5));
});
