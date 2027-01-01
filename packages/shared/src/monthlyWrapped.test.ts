import { describe, expect, it } from 'vitest';
import { monthlyWrapped, previousMonth, wrappedDue, wrappedMonths, type WrappedInput } from './monthlyWrapped';
import type { WorkoutLogEntry } from './types';

const lift = (id: string, date: string, name: string, lifts: [string, number, number[]][], extra: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry => ({
  id, date, workoutName: name, durationMin: 50,
  exerciseLogs: lifts.map(([exerciseId, kg, reps]) => ({ exerciseId, exerciseName: exerciseId, sets: reps.map((r) => ({ weightKg: kg, reps: r })) })),
  ...extra,
});

const base = (workouts: WorkoutLogEntry[]): WrappedInput => ({
  month: '2026-11', workouts, food: [], sleep: [], steps: [], weights: [], bodyweightKg: 80, targets: { calories: 2400, proteinG: 160 },
});

describe('monthlyWrapped', () => {
  const october = [lift('o1', '2026-10-05', 'Upper', [['bench-press', 60, [8, 8]]]), lift('o2', '2026-10-12', 'Upper', [['bench-press', 60, [8, 8]]])];
  const november = [
    lift('n1', '2026-11-02', 'Upper', [['bench-press', 62.5, [8, 8, 8]]], { feel: 4 }),
    lift('n2', '2026-11-03', 'Lower', [['squat', 100, [5, 5, 5]]], { feel: 5 }),
    lift('n3', '2026-11-04', 'Upper', [['bench-press', 65, [6, 6]]]),
    lift('n4', '2026-11-09', 'Upper', [['bench-press', 67.5, [5, 5]]], { feel: 3 }),
    lift('n5', '2026-11-16', 'Run', [], { cardio: [{ activity: 'run', durationMin: 30, distanceKm: 5.2 }] }),
  ];

  it('counts the month: sessions, time, rhythm', () => {
    const w = monthlyWrapped(base([...october, ...november]))!;
    expect(w.label).toBe('November 2026');
    expect(w.sessions).toBe(5);
    expect(w.minutes).toBe(250);
    expect(w.longestStreakDays).toBe(3);
    expect(w.favouriteDay).toBe('Monday');
    // Nov 2026 starts on a Sunday: weeks of Oct 26, Nov 2, 9, 16, 23, 30 — trained in three.
    expect(w.activeWeeks).toEqual({ active: 3, of: 6, trained: [false, true, true, true, false, false] });
  });

  it('weight lifted, its equivalent, and the muscles', () => {
    const w = monthlyWrapped(base([...october, ...november]))!;
    expect(w.volumeKg).toBe(62.5 * 24 + 100 * 15 + 65 * 12 + 67.5 * 10);
    expect(w.equivalent?.text).toMatch(/^about/);
    expect(w.topMuscles[0].label).toBe('Chest');
  });

  it('the biggest gain is against everything before the month', () => {
    expect(monthlyWrapped(base([...october, ...november]))!.biggestGain).toEqual({ exerciseName: 'bench-press', fromKg: 60, toKg: 67.5 });
  });

  it('cardio, feel and the comparison with last month', () => {
    const w = monthlyWrapped(base([...october, ...november]))!;
    expect(w.cardio).toEqual({ sessions: 1, minutes: 30, km: 5.2 });
    expect(w.feel).toMatchObject({ average: 4, rated: 3 });
    expect(w.vsLastMonth?.sessionsDelta).toBe(3);
    expect(w.vsLastMonth?.volumePct).toBeGreaterThan(100);
  });

  it('nutrition, steps, sleep and weight only when there is enough of each', () => {
    const food = Array.from({ length: 6 }, (_, i) => ({ id: `f${i}`, date: `2026-11-0${i + 1}`, meal: 'lunch' as const, name: 'x', quantity: 1, calories: 2200, proteinG: i < 4 ? 160 : 100, carbsG: 0, fatG: 0, source: 'manual' as const, loggedAt: '' }));
    const w = monthlyWrapped({
      ...base(november), food,
      steps: [{ date: '2026-11-01', steps: 8000 }, { date: '2026-11-02', steps: 14000 }],
      sleep: [{ date: '2026-11-01', hours: 7 }],
      weights: [{ date: '2026-11-01', weightKg: 84 }, { date: '2026-11-28', weightKg: 82.6 }],
    })!;
    expect(w.nutrition).toEqual({ daysLogged: 6, proteinDays: 4, avgCalories: 2200 });
    expect(w.steps).toEqual({ total: 22000, dailyAverage: 11000, best: { date: '2026-11-02', steps: 14000 } });
    expect(w.sleep).toBeNull();
    expect(w.weight).toEqual({ startKg: 84, endKg: 82.6, changeKg: -1.4 });
  });

  it('a persona from what stood out', () => {
    expect(monthlyWrapped(base([...october, ...november]))!.persona.title).toBe('Building Momentum');
    const every = Array.from({ length: 16 }, (_, i) => lift(`e${i}`, `2026-11-${String(i + 1).padStart(2, '0')}`, 'Full', [['squat', 80, [5]]]));
    expect(monthlyWrapped(base(every))!.persona.title).toBe('The Machine');
  });

  it('too quiet a month has no Wrapped', () => {
    expect(monthlyWrapped(base(november.slice(0, 2)))).toBeNull();
  });
});

describe('which months', () => {
  const logs = [
    ...['2026-10-01', '2026-10-03', '2026-10-05'].map((d, i) => lift(`a${i}`, d, 'x', [])),
    ...['2026-11-01', '2026-11-03', '2026-11-05', '2026-11-07'].map((d, i) => lift(`b${i}`, d, 'x', [])),
    ...['2026-12-01', '2026-12-02', '2026-12-03'].map((d, i) => lift(`c${i}`, d, 'x', [])),
  ];
  it('finished months with enough sessions, newest first', () => {
    expect(wrappedMonths(logs, '2026-12-08')).toEqual(['2026-11', '2026-10']);
  });
  it('last month is due in the first ten days', () => {
    expect(wrappedDue(logs, '2026-12-08')).toBe('2026-11');
    expect(wrappedDue(logs, '2026-12-11')).toBeNull();
    expect(previousMonth('2026-01')).toBe('2025-12');
  });
});
