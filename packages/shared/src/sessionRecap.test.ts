import { describe, expect, it } from 'vitest';
import { compareToLast, feelFactors, feelPattern, lifetimeMilestone, sessionVolume, volumeEquivalent, type FeelContext } from './sessionRecap';
import type { ExerciseLogEntry, FoodEntry, WorkoutLogEntry } from './types';

const sets = (kg: number, ...reps: number[]) => reps.map((r) => ({ weightKg: kg, reps: r }));
const lift = (exerciseId: string, s: { weightKg: number; reps: number }[]): ExerciseLogEntry => ({ exerciseId, exerciseName: exerciseId, sets: s });
const session = (id: string, date: string, workoutName: string, logs: ExerciseLogEntry[], durationMin = 50): WorkoutLogEntry => ({ id, date, workoutName, durationMin, exerciseLogs: logs });
const food = (date: string, kcal: number, protein: number): FoodEntry => ({ id: `${date}-${kcal}-${protein}`, date, meal: 'lunch', name: 'x', quantity: 1, calories: kcal, proteinG: protein, carbsG: 0, fatG: 0, source: 'manual', loggedAt: `${date}T12:00:00Z` });

describe('sessionVolume', () => {
  it('adds weight × reps over every set', () => {
    expect(sessionVolume([lift('bench-press', sets(60, 10, 10))], 80)).toBe(1200);
  });
  it('counts the body on bodyweight moves, at its share, plus anything added', () => {
    // A push-up moves about 64% of an 80 kg body: 51.2 kg × 20 reps.
    expect(sessionVolume([lift('push-up', sets(0, 10, 10))], 80)).toBe(1024);
    // A weighted pull-up: all of the body plus the 10 kg belt.
    expect(sessionVolume([lift('pull-up', sets(10, 5))], 80)).toBe(450);
  });
  it('holds and cardio move nothing', () => {
    expect(sessionVolume([lift('plank', sets(0, 60)), lift('running', sets(0, 30))], 80)).toBe(0);
  });
});

describe('volumeEquivalent', () => {
  it('picks the thing that comes out nearest ten of', () => {
    expect(volumeEquivalent(6240)).toMatchObject({ count: 10, thing: 'cows', emoji: '🐄', text: 'about 10 cows' });
    expect(volumeEquivalent(400)?.thing).toBe('golden retrievers');
    expect(volumeEquivalent(70000)?.thing).toBe('T. rexes');
  });
  it('keeps a decimal for small counts, and says "one"', () => {
    expect(volumeEquivalent(160000)?.text).toBe('about 13 city buses');
    expect(volumeEquivalent(30)?.text).toBe('about 1 golden retriever');
  });
  it('nothing for next to nothing', () => {
    expect(volumeEquivalent(20)).toBeNull();
  });
});

describe('lifetimeMilestone', () => {
  it('notices the total crossing a milestone', () => {
    expect(lifetimeMilestone(149_000, 151_000)?.text).toBe("You've now lifted 150 tonnes in total — the weight of a blue whale.");
    expect(lifetimeMilestone(9_000, 12_000)?.text).toBe("You've now lifted 10 tonnes in total.");
    expect(lifetimeMilestone(900, 1_100)?.text).toBe("You've now lifted 1 tonne in total.");
  });
  it('the biggest one crossed, and nothing when none is', () => {
    expect(lifetimeMilestone(900, 11_000)?.kg).toBe(10_000);
    expect(lifetimeMilestone(100, 900)).toBeNull();
  });
});

describe('compareToLast', () => {
  const history = [session('a', '2026-12-01', 'Upper A', [lift('bench-press', sets(60, 10, 10, 10))]), session('b', '2026-12-03', 'Lower A', [lift('squat', sets(100, 5))])];
  it('compares with the last session of the same name', () => {
    const now = { workoutName: 'Upper A', date: '2026-12-08', durationMin: 55, exerciseLogs: [lift('bench-press', sets(62.5, 10, 10, 10))] };
    expect(compareToLast(now, history, 80)).toEqual({ lastDate: '2026-12-01', volumeDeltaPct: 4, repsDelta: 0, minutesDelta: 5 });
  });
  it('nothing the first time', () => {
    expect(compareToLast({ workoutName: 'Push', date: '2026-12-08', durationMin: 40, exerciseLogs: [] }, history, 80)).toBeNull();
  });
});

describe('feelFactors', () => {
  const D = '2026-12-08';
  const base: FeelContext = { date: D, exerciseLogs: [lift('bench-press', sets(60, 10))], personalBests: 0, comparison: null, history: [], sleep: [], food: [], targets: { calories: 2400, proteinG: 160 } };

  it('a good day: bests, more weight, sleep, protein, rest', () => {
    const f = feelFactors({
      ...base,
      personalBests: 2,
      comparison: { lastDate: '2026-12-01', volumeDeltaPct: 8, repsDelta: 3, minutesDelta: 0 },
      sleep: [{ date: D, hours: 8 }],
      food: [food('2026-12-07', 1200, 90), food('2026-12-07', 1100, 80)],
      history: [session('x', '2026-12-05', 'Lower', [lift('squat', sets(100, 5))])],
    });
    expect(f).toEqual([
      { tone: 'good', text: '2 new personal bests' },
      { tone: 'good', text: '8% more weight lifted than last time' },
      { tone: 'good', text: 'You slept 8 h' },
      { tone: 'good', text: 'Protein on target yesterday (170 g)' },
      { tone: 'good', text: '2 rest days before this' },
    ]);
  });

  it('a rough day: short sleep, under-eating, no rest, sore muscles', () => {
    const f = feelFactors({
      ...base,
      comparison: { lastDate: '2026-12-01', volumeDeltaPct: -15, repsDelta: -6, minutesDelta: 0 },
      sleep: [{ date: D, hours: 5 }],
      food: [food('2026-12-07', 900, 40), food('2026-12-07', 600, 30)],
      history: [
        session('x', '2026-12-07', 'Push', [lift('incline-db-press', sets(25, 10, 10, 10, 9))]),
        session('y', '2026-12-06', 'Legs', [lift('squat', sets(100, 5))]),
      ],
    });
    expect(f.map((x) => x.tone)).toEqual(['bad', 'bad', 'bad', 'bad', 'bad', 'bad']);
    expect(f.map((x) => x.text)).toEqual([
      '15% less weight lifted than last time',
      'Only 5 h of sleep last night',
      'Low protein yesterday (70 g of 160 g)',
      '900 kcal under target yesterday',
      '3rd day of training in a row',
      'Chest was still recovering from yesterday',
    ]);
  });

  it('a long break is a reason too', () => {
    const f = feelFactors({ ...base, history: [session('x', '2026-11-28', 'Push', [lift('squat', sets(100, 5))])] });
    expect(f).toEqual([{ tone: 'bad', text: 'First session in 10 days' }]);
  });

  it('says nothing it doesn’t know', () => {
    expect(feelFactors(base)).toEqual([]);
  });
});

describe('feelPattern', () => {
  const days = ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09', '2026-11-11', '2026-11-13'];
  const rated = days.map((d, i) => ({ log: session(`s${i}`, d, 'Full', []), feel: i < 3 ? 5 : 2 }));
  it('finds what goes with the good sessions', () => {
    const sleep = days.map((d, i) => ({ date: d, hours: i < 3 ? 8 : 5.5 }));
    expect(feelPattern(rated, sleep, [], { proteinG: 160 })).toBe('Your sessions feel better after 7+ hours of sleep: 5.0 vs 2.0 out of 5.');
  });
  it('needs enough on both sides', () => {
    expect(feelPattern(rated.slice(0, 4), days.map((d) => ({ date: d, hours: 8 })), [], { proteinG: 160 })).toBeNull();
  });
});
