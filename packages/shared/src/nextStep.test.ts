import { describe, expect, it } from 'vitest';
import { nextStep, type DayState } from './nextStep';

const day: DayState = {
  hour: 8,
  today: '2026-12-03',
  loggedMeals: [],
  weighInDates: ['2026-11-30', '2026-12-01', '2026-12-02'],
  workoutToday: { name: 'Push', exercises: 4 },
  trainedToday: false,
  proteinLeft: 150,
  waterMl: 0,
  waterTargetMl: 3000,
};

describe('nextStep', () => {
  it('starts the day with the weigh-in, for someone who weighs in regularly', () => {
    expect(nextStep(day)).toEqual({ kind: 'weigh_in' });
  });

  it('doesn’t ask a weekly weigher every morning', () => {
    expect(nextStep({ ...day, weighInDates: ['2026-11-26'] })).toEqual({ kind: 'meal', meal: 'breakfast' });
  });

  it('then the meal for the hour, then the workout', () => {
    expect(nextStep({ ...day, weighInDates: [...day.weighInDates, day.today] })).toEqual({ kind: 'meal', meal: 'breakfast' });
    expect(nextStep({ ...day, hour: 13, loggedMeals: ['breakfast'] })).toEqual({ kind: 'meal', meal: 'lunch' });
    expect(nextStep({ ...day, hour: 13, loggedMeals: ['breakfast', 'lunch'] })).toEqual({ kind: 'workout', name: 'Push', exercises: 4 });
  });

  it('in the evening: protein still to eat, once the workout is done', () => {
    const evening = { ...day, hour: 19, loggedMeals: ['breakfast', 'lunch', 'dinner'] as DayState['loggedMeals'], trainedToday: true };
    expect(nextStep({ ...evening, proteinLeft: 45.4 })).toEqual({ kind: 'protein', proteinLeft: 45 });
    expect(nextStep({ ...evening, proteinLeft: 20, waterMl: 2500 })).toBeNull();
  });

  it('water, when well behind an even pace through the day', () => {
    const afternoon = { ...day, hour: 14, loggedMeals: ['breakfast', 'lunch'] as DayState['loggedMeals'], trainedToday: true };
    // By 2 p.m. half of 3 L is due: 1.5 L.
    expect(nextStep({ ...afternoon, waterMl: 750 })).toEqual({ kind: 'water', behindMl: 750 });
    expect(nextStep({ ...afternoon, waterMl: 1200 })).toBeNull();
  });

  it('a rest day goes straight past the workout', () => {
    expect(nextStep({ ...day, hour: 13, loggedMeals: ['breakfast', 'lunch'], workoutToday: null, waterMl: 2000 })).toBeNull();
  });

  it('leaves the night alone', () => {
    expect(nextStep({ ...day, hour: 2 })).toBeNull();
  });
});
