import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from './data/exercises';
import { MUSCLE_GROUPS, browseExercises, equipmentKind } from './exerciseBrowse';
import { MUSCLES } from './muscles';

const names = (list: { name: string }[]) => list.map((e) => e.name);

describe('equipmentKind', () => {
  it('reads the kit from the equipment text', () => {
    expect(equipmentKind('Cable Machine')).toBe('cable');
    expect(equipmentKind('EZ-Bar')).toBe('barbell');
    expect(equipmentKind('Dumbbells')).toBe('dumbbell');
    expect(equipmentKind('Smith Machine')).toBe('machine');
    expect(equipmentKind('Pull-Up Bar')).toBe('bodyweight');
  });
  it('puts all but the odd bit of kit in a named kind', () => {
    expect(EXERCISE_LIBRARY.filter((e) => equipmentKind(e.equipment) === 'other').map((e) => e.id).sort()).toEqual(['ab-wheel-rollout', 'jump-rope', 'kettlebell-swing']);
  });
});

describe('browseExercises', () => {
  it('every muscle belongs to exactly one group', () => {
    const grouped = MUSCLE_GROUPS.flatMap((g) => g.muscles);
    expect([...grouped].sort()).toEqual([...MUSCLES].sort());
  });

  it('with nothing chosen, lists the whole library alphabetically', () => {
    const { main, also } = browseExercises(EXERCISE_LIBRARY, {});
    expect(main).toHaveLength(EXERCISE_LIBRARY.length);
    expect(names(main)).toEqual([...names(main)].sort((a, b) => a.localeCompare(b)));
    expect(also).toEqual([]);
  });

  it('a group lists what mainly works any of its muscles, and helpers separately', () => {
    const { main, also } = browseExercises(EXERCISE_LIBRARY, { group: 'back' });
    expect(names(main)).toEqual(expect.arrayContaining(['Pull-Up', 'Seated Cable Row', '45° Back Extension', 'Back Extension Machine']));
    // The squat loads the lower back without being for it.
    expect(names(also)).toContain('Barbell Back Squat');
    expect(names(also)).not.toContain('Pull-Up');
    expect(main.some((e) => also.includes(e))).toBe(false);
  });

  it('one muscle narrows it', () => {
    const { main } = browseExercises(EXERCISE_LIBRARY, { group: 'back', muscle: 'lower_back' });
    expect(names(main)).toEqual(['45° Back Extension', 'Back Extension Machine', 'Conventional Deadlift', 'Good Morning', 'Rack Pull', 'Superman Raise']);
  });

  it('filters by equipment', () => {
    const { main } = browseExercises(EXERCISE_LIBRARY, { muscle: 'triceps', equipment: 'cable' });
    expect(names(main)).toEqual(['Overhead Cable Tricep Extension', 'Rope Pushdown', 'Single-Arm Cable Pushdown', 'Tricep Pushdown']);
  });

  it('search matches every word, anywhere in the name', () => {
    expect(names(browseExercises(EXERCISE_LIBRARY, { query: 'cable fly' }).main)).toEqual(['Cable Fly', 'High-to-Low Cable Fly', 'Low-to-High Cable Fly', 'Rear Delt Cable Fly']);
    expect(names(browseExercises(EXERCISE_LIBRARY, { group: 'shoulders', query: 'lateral' }).main)).toEqual(['Cable Lateral Raise', 'Dumbbell Lateral Raise', 'Machine Lateral Raise']);
  });

  it('cardio is its own group', () => {
    const { main } = browseExercises(EXERCISE_LIBRARY, { group: 'cardio' });
    expect(main.every((e) => e.category === 'cardio')).toBe(true);
    expect(main.length).toBe(7);
  });

  it('every group and muscle has plenty to choose from', () => {
    for (const g of MUSCLE_GROUPS) {
      expect(browseExercises(EXERCISE_LIBRARY, { group: g.id }).main.length, g.id).toBeGreaterThanOrEqual(5);
      for (const m of g.muscles) expect(browseExercises(EXERCISE_LIBRARY, { muscle: m }).main.length, m).toBeGreaterThanOrEqual(3);
    }
  });
});
