import { describe, expect, it } from 'vitest';
import { describeMerge, mergeHealth, sleepByNight, weightByDay, type HealthSnapshot } from './healthSync';

const empty = { steps: [], sleep: [], weights: [], workouts: [] };
const RUN_ID = '6F9619FF-8B86-D011-B42D-00C04FC964FF';

describe('mergeHealth', () => {
  const snap: HealthSnapshot = {
    steps: [{ date: '2026-12-01', steps: 9500 }, { date: '2026-12-02', steps: 4000 }],
    sleep: [{ date: '2026-12-01', hours: 7.4 }, { date: '2026-12-02', hours: 6.1 }],
    weights: [{ date: '2026-12-01', weightKg: 83.2 }, { date: '2026-12-02', weightKg: 83 }],
    workouts: [{ id: RUN_ID, date: '2026-12-01', activity: 'run', durationMin: 31.6, distanceKm: 5.234 }],
  };

  it('takes everything into an empty app', () => {
    const m = mergeHealth(empty, snap);
    expect(m.steps).toHaveLength(2);
    expect(m.sleep).toHaveLength(2);
    expect(m.weights).toHaveLength(2);
    expect(m.workouts).toEqual([{
      id: RUN_ID.toLowerCase(), date: '2026-12-01', workoutName: 'Run', durationMin: 32, notes: 'From Health',
      cardio: [{ activity: 'run', durationMin: 32, distanceKm: 5.23 }],
    }]);
    expect(describeMerge(m)).toBe('Added 2 days of steps, 2 nights of sleep, 2 weigh-ins and 1 workout.');
  });

  it('steps: the higher count wins; sleep and weight: what was typed stays', () => {
    const m = mergeHealth(
      { ...empty, steps: [{ date: '2026-12-01', steps: 12000 }, { date: '2026-12-02', steps: 1000 }], sleep: [{ date: '2026-12-01', hours: 8 }], weights: [{ date: '2026-12-02', weightKg: 84 }] },
      snap,
    );
    expect(m.steps).toEqual([{ date: '2026-12-02', steps: 4000 }]);
    expect(m.sleep).toEqual([{ date: '2026-12-02', hours: 6.1 }]);
    expect(m.weights).toEqual([{ date: '2026-12-01', weightKg: 83.2 }]);
  });

  it('a workout never comes in twice, nor over one logged by hand', () => {
    const again = mergeHealth({ ...empty, workouts: [{ id: RUN_ID.toLowerCase(), date: '2026-12-01', workoutName: 'Run', durationMin: 32 }] }, snap);
    expect(again.workouts).toEqual([]);
    const byHand = mergeHealth({ ...empty, workouts: [{ id: 'x', date: '2026-12-01', workoutName: 'Run', durationMin: 30, cardio: [{ activity: 'run', durationMin: 30 }] }] }, snap);
    expect(byHand.workouts).toEqual([]);
    const different = mergeHealth({ ...empty, workouts: [{ id: 'x', date: '2026-12-01', workoutName: 'Walk', durationMin: 30, cardio: [{ activity: 'walk', durationMin: 30 }] }] }, snap);
    expect(different.workouts).toHaveLength(1);
  });

  it('nothing new says so', () => {
    expect(describeMerge(mergeHealth({ ...empty, steps: snap.steps, sleep: snap.sleep, weights: snap.weights, workouts: [{ id: RUN_ID, date: 'x', workoutName: 'Run', durationMin: 1 }] }, snap))).toBe('Up to date — nothing new.');
  });
});

describe('sleepByNight', () => {
  const at = (d: string, h: number, m = 0) => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
  it('merges the phone’s and the watch’s overlapping records, and counts only sleep', () => {
    const nights = sleepByNight([
      { start: at('2026-12-01', 23), end: at('2026-12-02', 3), asleep: true }, // phone
      { start: at('2026-12-02', 1), end: at('2026-12-02', 6, 30), asleep: true }, // watch, overlapping
      { start: at('2026-12-02', 6, 30), end: at('2026-12-02', 7), asleep: false }, // awake in bed
      { start: at('2026-12-02', 14), end: at('2026-12-02', 14, 30), asleep: true }, // nap
    ]);
    expect(nights).toEqual([{ date: '2026-12-02', hours: 8 }]);
  });
});

describe('weightByDay', () => {
  it('the last reading of each day', () => {
    expect(weightByDay([
      { time: new Date('2026-12-01T07:00:00'), kg: 83.44 },
      { time: new Date('2026-12-01T21:00:00'), kg: 84.1 },
      { time: new Date('2026-12-02T07:00:00'), kg: 83.2 },
    ])).toEqual([{ date: '2026-12-01', weightKg: 84.1 }, { date: '2026-12-02', weightKg: 83.2 }]);
  });
});
