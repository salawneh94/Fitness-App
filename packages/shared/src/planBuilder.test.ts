import { describe, expect, it } from 'vitest';
import { buildPlan, defaultTrainingPrefs, readTrainingPrefs, type TrainingPrefs } from './planBuilder';
import { equipmentKind } from './exerciseBrowse';
import { estimateMinutes } from './timeFit';
import { musclesFor } from './muscles';
import { progressionOf } from './calisthenics';
import type { Weekday } from './types';

const gym4 = defaultTrainingPrefs({ preferredDaysPerWeek: 4, goal: 'build_muscle', trainingStyle: 'gym' });
const with_ = (base: TrainingPrefs, patch: Partial<TrainingPrefs>): TrainingPrefs => ({ ...base, ...patch });
const area = (p: TrainingPrefs, a: keyof TrainingPrefs['areas'], v: Partial<TrainingPrefs['areas']['chest']>) =>
  ({ ...p, areas: { ...p.areas, [a]: { ...p.areas[a], ...v } } });
const lifts = (plan: ReturnType<typeof buildPlan>) => plan.days.flatMap((d) => d.exercises.filter((e) => e.category !== 'cardio'));
const timesFor = (plan: ReturnType<typeof buildPlan>, a: string) => plan.summary.find((s) => s.area === a)?.timesPerWeek ?? 0;
const gap = (a: Weekday, b: Weekday) => {
  const days: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const d = Math.abs(days.indexOf(a) - days.indexOf(b));
  return Math.min(d, 7 - d);
};

describe('defaultTrainingPrefs', () => {
  it('starts from what sign-up knows', () => {
    expect(gym4.strengthDays).toEqual(['Mon', 'Wed', 'Fri', 'Sat']);
    expect(gym4.homeDays).toEqual([]);
    const cali = defaultTrainingPrefs({ preferredDaysPerWeek: 3, goal: 'lose_fat', trainingStyle: 'calisthenics' });
    expect(cali.homeKit).toEqual(['bodyweight']);
    expect(cali.cardio.days.length).toBe(2); // fat loss gets cardio on two free days
    expect(cali.cardio.days.some((d) => cali.strengthDays.includes(d))).toBe(false);
  });
});

describe('buildPlan', () => {
  it('lays out a classic split for the days: 4 days is upper / lower', () => {
    const plan = buildPlan(gym4);
    expect(plan.days.map((d) => d.day)).toEqual(['Mon', 'Wed', 'Fri', 'Sat']);
    expect(plan.days.map((d) => d.name)).toEqual(['Upper body A', 'Legs A', 'Upper body B', 'Legs B']);
    expect(plan.notes).toEqual([]);
  });

  it('trains every area twice a week by default, never on back-to-back days when it can help it', () => {
    const plan = buildPlan(gym4);
    for (const s of plan.summary) expect(s.timesPerWeek, s.area).toBe(2);
    for (const a of ['chest', 'back', 'legs']) {
      const on = plan.days.filter((d) => d.areas.some((x) => x.area === a)).map((d) => d.day);
      expect(gap(on[0], on[1]), a).toBeGreaterThanOrEqual(2);
    }
  });

  it('follows the times a week asked for: chest once, abs three times', () => {
    const p = area(area(with_(gym4, { experience: 'intermediate' }), 'chest', { frequency: 1 }), 'abs', { frequency: 3 });
    const plan = buildPlan(p);
    expect(timesFor(plan, 'chest')).toBe(1);
    expect(timesFor(plan, 'abs')).toBe(3);
  });

  it('can leave an area out', () => {
    const plan = buildPlan(area(gym4, 'arms', { frequency: 0 }));
    expect(timesFor(plan, 'arms')).toBe(0);
  });

  it('more emphasis means more sets', () => {
    const normal = buildPlan(gym4).summary.find((s) => s.area === 'glutes')!.sets;
    const more = buildPlan(area(gym4, 'glutes', { emphasis: 'more' })).summary.find((s) => s.area === 'glutes')!.sets;
    expect(more).toBeGreaterThan(normal);
  });

  it('says when it can’t do what was asked', () => {
    const plan = buildPlan(area(with_(gym4, { strengthDays: ['Mon', 'Thu'] }), 'abs', { frequency: 3 }));
    expect(timesFor(plan, 'abs')).toBe(2);
    expect(plan.notes[0]).toMatch(/Abs & core is set to 3× a week, but there are 2 training days/);
  });

  it('uses only the kit there is, and leans to the favourite', () => {
    const machines = buildPlan(with_(gym4, { gymKit: ['machine', 'cable', 'bodyweight'], favoriteKit: ['machine'] }));
    expect(lifts(machines).every((e) => ['machine', 'cable', 'bodyweight'].includes(equipmentKind(e.equipment)))).toBe(true);
    expect(lifts(machines).filter((e) => equipmentKind(e.equipment) === 'machine').length).toBeGreaterThan(lifts(machines).length / 2);
    const dumbbells = buildPlan(with_(gym4, { favoriteKit: ['dumbbell'] }));
    const chest = dumbbells.days.flatMap((d) => d.exercises.filter((e) => d.areaOf[e.id] === 'chest'));
    expect(chest.every((e) => equipmentKind(e.equipment) === 'dumbbell')).toBe(true);
  });

  it('home days use the home kit; gym days the gym', () => {
    const plan = buildPlan(with_(gym4, { homeDays: ['Wed'], homeKit: ['bodyweight', 'dumbbell'] }));
    const wed = plan.days.find((d) => d.day === 'Wed')!;
    expect(wed.location).toBe('home');
    expect(wed.name).toMatch(/· Home$/);
    expect(wed.exercises.every((e) => ['bodyweight', 'dumbbell'].includes(equipmentKind(e.equipment)))).toBe(true);
    expect(plan.days.find((d) => d.day === 'Mon')!.location).toBe('gym');
  });

  it('never schedules an avoided exercise, and uses favourites where they fit', () => {
    const plan = buildPlan(with_(gym4, { avoid: ['lat-pulldown', 'leg-press'], favorites: ['barbell-row'] }));
    expect(lifts(plan).some((e) => e.id === 'lat-pulldown' || e.id === 'leg-press')).toBe(false);
    expect(lifts(plan).some((e) => e.id === 'barbell-row')).toBe(true);
  });

  it('keeps each session to its length, cardio included', () => {
    for (const minutes of [30, 45, 60]) {
      const plan = buildPlan(with_(gym4, { sessionMinutes: minutes, experience: 'advanced' }));
      for (const d of plan.days) expect(estimateMinutes(d.exercises), `${minutes}: ${d.day}`).toBeLessThanOrEqual(minutes + 3);
    }
  });

  it('cardio goes alone on a rest day, or after the lifting', () => {
    const plan = buildPlan(with_(gym4, { cardio: { days: ['Tue', 'Fri'], activity: 'running', minutes: 20 } }));
    const tue = plan.days.find((d) => d.day === 'Tue')!;
    expect(tue.name).toBe('Cardio · 20 min');
    expect(tue.exercises.map((e) => [e.id, e.notes])).toEqual([['running', '20 min']]);
    const fri = plan.days.find((d) => d.day === 'Fri')!;
    expect(fri.exercises.at(-1)!.id).toBe('running');
    expect(estimateMinutes(fri.exercises)).toBeLessThanOrEqual(63);
  });

  it('calisthenics at home: bodyweight only, at a level that suits the experience', () => {
    const base = defaultTrainingPrefs({ preferredDaysPerWeek: 3, goal: 'build_muscle', trainingStyle: 'calisthenics' });
    const level = (exp: TrainingPrefs['experience']) => {
      const plan = buildPlan(with_(base, { experience: exp }));
      expect(lifts(plan).every((e) => equipmentKind(e.equipment) === 'bodyweight')).toBe(true);
      const places = lifts(plan).map((e) => progressionOf(e.id)).filter((p) => p && p.of > 2);
      return places.reduce((s, p) => s + (p!.level - 1) / (p!.of - 1), 0) / places.length;
    };
    expect(level('advanced')).toBeGreaterThan(level('beginner') + 0.2);
  });

  it('every exercise is chosen for a muscle of its area, with sensible sets', () => {
    const plan = buildPlan(with_(gym4, { experience: 'intermediate' }));
    for (const d of plan.days) {
      for (const e of d.exercises) {
        const a = d.areaOf[e.id];
        expect(a, e.id).toBeDefined();
        expect(musclesFor(e)!.primary.length).toBeGreaterThan(0);
        expect(e.sets).toBeGreaterThanOrEqual(2);
        expect(e.sets).toBeLessThanOrEqual(5);
      }
      // No exercise twice in one day.
      expect(new Set(d.exercises.map((e) => e.id)).size).toBe(d.exercises.length);
    }
  });

  it('is the same every time for the same answers', () => {
    expect(JSON.stringify(buildPlan(gym4))).toBe(JSON.stringify(buildPlan(gym4)));
  });

  it('6 days is push / pull / legs twice', () => {
    const plan = buildPlan(defaultTrainingPrefs({ preferredDaysPerWeek: 6, goal: 'build_muscle', trainingStyle: 'gym' }));
    expect(plan.days.map((d) => d.name)).toEqual(['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B']);
  });
});

describe('readTrainingPrefs', () => {
  it('reads back what was saved', () => {
    expect(readTrainingPrefs(JSON.parse(JSON.stringify(gym4)))).toEqual(gym4);
  });
  it('fills in or drops what it doesn’t understand', () => {
    const r = readTrainingPrefs({ strengthDays: ['Mon', 'Funday'], gymKit: ['laser'], experience: 'god', areas: { chest: { emphasis: 'huge', frequency: 9 } }, avoid: ['nope', 'squat'] })!;
    expect(r.strengthDays).toEqual(['Mon']);
    expect(r.gymKit).toContain('barbell');
    expect(r.experience).toBe('beginner');
    expect(r.areas.chest).toEqual({ emphasis: 'normal', frequency: 'auto' });
    expect(r.avoid).toEqual(['squat']);
  });
  it('nothing usable is nothing', () => {
    expect(readTrainingPrefs(null)).toBeUndefined();
    expect(readTrainingPrefs({ strengthDays: [] })).toBeUndefined();
  });
});
