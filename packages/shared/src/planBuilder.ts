import type { Exercise, Profile, Weekday } from './types';
import type { Muscle } from './muscles';
import { musclesFor } from './muscles';
import type { EquipmentKind } from './exerciseBrowse';
import { equipmentKind } from './exerciseBrowse';
import { EXERCISE_LIBRARY, findExercise } from './data/exercises';
import { MOVEMENT_PATTERN } from './progression';
import { estimateMinutes, fitToTime, isMainLift } from './timeFit';
import { progressionOf } from './calisthenics';
import { planWeekdays } from './planRecommendation';

// --- Preferences -----------------------------------------------------------------------------------

export type BodyArea = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'abs';
export type Emphasis = 'less' | 'normal' | 'more';
/** Times a week; 'auto' lets the builder decide, 0 leaves the area out. */
export type AreaFrequency = 'auto' | 0 | 1 | 2 | 3;
export type Experience = 'beginner' | 'intermediate' | 'advanced';

export const BODY_AREAS: { id: BodyArea; label: string; muscles: Muscle[] }[] = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['lats', 'upper_back', 'lower_back'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['shoulders'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'calves'] },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'] },
  { id: 'abs', label: 'Abs & core', muscles: ['abs', 'obliques'] },
];

/** The cardio the builder can schedule — library exercise ids. */
export const CARDIO_CHOICES: { id: string; label: string }[] = [
  { id: 'incline-walk', label: 'Incline walk' },
  { id: 'running', label: 'Run' },
  { id: 'cycling', label: 'Bike' },
  { id: 'rowing-machine', label: 'Rower' },
  { id: 'elliptical', label: 'Elliptical' },
  { id: 'stair-climber', label: 'Stairs' },
  { id: 'jump-rope', label: 'Jump rope' },
];

export interface TrainingPrefs {
  /** The days with strength training. */
  strengthDays: Weekday[];
  /** Of all training days, the ones done at home; the rest are at the gym. */
  homeDays: Weekday[];
  sessionMinutes: number;
  experience: Experience;
  /** What the gym has that they'll use. */
  gymKit: EquipmentKind[];
  /** What there is at home. */
  homeKit: EquipmentKind[];
  /** Kit they'd rather use when there's a choice. */
  favoriteKit: EquipmentKind[];
  areas: Record<BodyArea, { emphasis: Emphasis; frequency: AreaFrequency }>;
  cardio: { days: Weekday[]; activity: string; minutes: number };
  /** Exercises never to schedule, and ones to use whenever they fit. */
  avoid: string[];
  favorites: string[];
}

const ALL_DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayIndex = (d: Weekday) => ALL_DAYS.indexOf(d);
const KITS: EquipmentKind[] = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'other'];

/**
 * Saved answers, as read back from the server: anything missing or unrecognised falls back to the
 * default, so a row written by an older or newer app version can't break the builder. Undefined
 * when there's nothing usable.
 */
export function readTrainingPrefs(raw: unknown): TrainingPrefs | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<TrainingPrefs>;
  const days = (v: unknown) => (Array.isArray(v) ? v.filter((d): d is Weekday => ALL_DAYS.includes(d)) : []);
  const kits = (v: unknown) => (Array.isArray(v) ? v.filter((k): k is EquipmentKind => KITS.includes(k)) : []);
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!findExercise(x)) : []);
  const strengthDays = days(r.strengthDays);
  if (strengthDays.length === 0) return undefined;
  const base = defaultTrainingPrefs({ preferredDaysPerWeek: strengthDays.length, goal: 'maintain', trainingStyle: 'gym' });
  const areas = { ...base.areas };
  for (const { id } of BODY_AREAS) {
    const a = (r.areas as Record<string, { emphasis?: unknown; frequency?: unknown }> | undefined)?.[id];
    if (!a) continue;
    areas[id] = {
      emphasis: a.emphasis === 'less' || a.emphasis === 'more' ? a.emphasis : 'normal',
      frequency: a.frequency === 0 || a.frequency === 1 || a.frequency === 2 || a.frequency === 3 ? a.frequency : 'auto',
    };
  }
  const cardio = (r.cardio ?? {}) as Partial<TrainingPrefs['cardio']>;
  return {
    strengthDays,
    homeDays: days(r.homeDays),
    sessionMinutes: typeof r.sessionMinutes === 'number' && r.sessionMinutes >= 15 && r.sessionMinutes <= 180 ? r.sessionMinutes : 60,
    experience: r.experience === 'intermediate' || r.experience === 'advanced' ? r.experience : 'beginner',
    gymKit: kits(r.gymKit).length ? kits(r.gymKit) : base.gymKit,
    homeKit: kits(r.homeKit).length ? kits(r.homeKit) : base.homeKit,
    favoriteKit: kits(r.favoriteKit),
    areas,
    cardio: {
      days: days(cardio.days),
      activity: typeof cardio.activity === 'string' && CARDIO_CHOICES.some((c) => c.id === cardio.activity) ? cardio.activity : 'incline-walk',
      minutes: typeof cardio.minutes === 'number' && cardio.minutes >= 5 && cardio.minutes <= 120 ? cardio.minutes : 30,
    },
    avoid: ids(r.avoid),
    favorites: ids(r.favorites),
  };
}

/** Sensible answers from what sign-up already knows, as the starting point for the builder. */
export function defaultTrainingPrefs(profile: Pick<Profile, 'preferredDaysPerWeek' | 'goal' | 'trainingStyle'>): TrainingPrefs {
  const days = Math.min(6, Math.max(1, profile.preferredDaysPerWeek || 3));
  const strengthDays = planWeekdays(days);
  const style = profile.trainingStyle ?? 'gym';
  const cardioGoal = profile.goal === 'lose_fat' || profile.goal === 'improve_endurance';
  const freeDays = ALL_DAYS.filter((d) => !strengthDays.includes(d));
  const cardioDays = cardioGoal ? freeDays.slice(0, Math.min(2, freeDays.length)) : [];
  const areas = Object.fromEntries(BODY_AREAS.map((a) => [a.id, { emphasis: 'normal' as Emphasis, frequency: 'auto' as AreaFrequency }])) as TrainingPrefs['areas'];
  return {
    strengthDays,
    homeDays: style === 'gym' ? [] : [...strengthDays, ...cardioDays],
    sessionMinutes: 60,
    experience: 'beginner',
    gymKit: ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight'],
    homeKit: style === 'calisthenics' ? ['bodyweight'] : ['bodyweight', 'dumbbell'],
    favoriteKit: style === 'calisthenics' ? ['bodyweight'] : [],
    areas,
    cardio: { days: cardioDays, activity: style === 'gym' ? 'incline-walk' : 'running', minutes: 30 },
    avoid: [],
    favorites: [],
  };
}

// --- Volume and frequency -------------------------------------------------------------------------------

/** Weekly working sets for an area at "normal" emphasis, by experience — the usual evidence-based ranges. */
const BASE_SETS: Record<BodyArea, Record<Experience, number>> = {
  chest: { beginner: 8, intermediate: 12, advanced: 15 },
  back: { beginner: 9, intermediate: 13, advanced: 16 },
  legs: { beginner: 9, intermediate: 12, advanced: 15 },
  shoulders: { beginner: 6, intermediate: 9, advanced: 12 },
  glutes: { beginner: 4, intermediate: 7, advanced: 9 },
  arms: { beginner: 6, intermediate: 10, advanced: 13 },
  abs: { beginner: 4, intermediate: 6, advanced: 8 },
};
const EMPHASIS_FACTOR: Record<Emphasis, number> = { less: 0.5, normal: 1, more: 1.4 };

export function weeklySets(area: BodyArea, prefs: Pick<TrainingPrefs, 'experience' | 'areas'>): number {
  return Math.round(BASE_SETS[area][prefs.experience] * EMPHASIS_FACTOR[prefs.areas[area].emphasis]);
}

/** Pushing, pulling and lower-body areas sit well together; mixing families makes a full-body day. */
const FAMILY: Record<BodyArea, 'push' | 'pull' | 'lower' | 'core'> = {
  chest: 'push', shoulders: 'push', back: 'pull', arms: 'pull', legs: 'lower', glutes: 'lower', abs: 'core',
};

/** The classic split for a number of training days. */
type DayType = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs';
const SPLITS: Record<number, DayType[]> = {
  1: ['full'],
  2: ['full', 'full'],
  3: ['full', 'full', 'full'],
  4: ['upper', 'lower', 'upper', 'lower'],
  5: ['upper', 'lower', 'push', 'pull', 'legs'],
  6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
  7: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'full'],
};
const ADMITS: Record<DayType, ('push' | 'pull' | 'lower' | 'core')[]> = {
  full: ['push', 'pull', 'lower', 'core'],
  upper: ['push', 'pull', 'core'],
  lower: ['lower', 'core'],
  push: ['push', 'core'],
  pull: ['pull', 'core'],
  legs: ['lower', 'core'],
};

// --- Exercise selection ---------------------------------------------------------------------------------

/** What a session for an area is made of, in order: each slot accepts any of its movement types. */
const SLOTS: Record<BodyArea, string[][]> = {
  chest: [['horizontal_push'], ['chest_fly', 'horizontal_push'], ['horizontal_push']],
  back: [['vertical_pull'], ['horizontal_pull'], ['vertical_pull', 'lat_isolation', 'horizontal_pull'], ['back_extension']],
  shoulders: [['vertical_push'], ['shoulder_raise'], ['rear_delt']],
  arms: [['biceps'], ['triceps'], ['biceps'], ['triceps'], ['wrist', 'grip']],
  legs: [['squat', 'bodyweight_squat', 'single_leg_squat'], ['hinge', 'knee_flexion'], ['lunge', 'single_leg_squat'], ['knee_extension', 'knee_flexion'], ['calf']],
  glutes: [['hip_extension'], ['hip_abduction', 'lunge'], ['hip_extension', 'hinge']],
  abs: [['trunk_flexion'], ['anti_extension'], ['rotation', 'anti_rotation', 'anti_lateral']],
};

/** Lifts most programs are built on — a small nudge toward the proven choice. */
const STAPLES = new Set(['bench-press', 'incline-db-press', 'squat', 'deadlift', 'rdl', 'ohp', 'pull-up', 'barbell-row', 'lat-pulldown', 'hip-thrust', 'leg-press', 'seated-cable-row', 'lateral-raise', 'leg-curl', 'calf-raise', 'plank', 'hanging-leg-raise']);

/** Where on a calisthenics progression to start, by experience (0 = easiest, 1 = hardest). */
const LEVEL_TARGET: Record<Experience, number> = { beginner: 0.25, intermediate: 0.5, advanced: 0.75 };

interface PickContext {
  prefs: TrainingPrefs;
  kit: EquipmentKind[];
  usedThisWeek: Set<string>;
  usedToday: Set<string>;
}

function score(e: Exercise, area: BodyArea, ctx: PickContext): number {
  const { prefs } = ctx;
  const kind = equipmentKind(e.equipment);
  let s = 0;
  if (prefs.favorites.includes(e.id)) s += 6;
  if (prefs.favoriteKit.includes(kind)) s += 3;
  if (STAPLES.has(e.id)) s += 1;
  // Beginners do better on stable kit; the advanced get the free-weight staples.
  if (prefs.experience === 'beginner' && (kind === 'machine' || kind === 'cable')) s += 1;
  if (prefs.experience === 'beginner' && kind === 'barbell' && isMainLift(e)) s -= 0.5;
  if (prefs.experience === 'advanced' && kind === 'barbell') s += 0.5;
  const place = progressionOf(e.id);
  if (place && place.of > 1) {
    const at = (place.level - 1) / (place.of - 1);
    s -= 4 * Math.abs(at - LEVEL_TARGET[prefs.experience]);
  } else if (kind === 'bodyweight' && area !== 'abs') {
    // A plain bodyweight move with no progression is a fallback, not a first choice.
    s -= 0.5;
  }
  if (ctx.usedThisWeek.has(e.id)) s -= 2; // variety across the week
  return s;
}

function candidates(area: BodyArea, patterns: string[], kit: EquipmentKind[], prefs: TrainingPrefs): Exercise[] {
  const muscles = BODY_AREAS.find((a) => a.id === area)!.muscles;
  return EXERCISE_LIBRARY.filter((e) => {
    if (e.category === 'cardio' || prefs.avoid.includes(e.id)) return false;
    if (!patterns.includes(MOVEMENT_PATTERN[e.id] ?? '')) return false;
    if (!kit.includes(equipmentKind(e.equipment))) return false;
    const m = musclesFor(e);
    return !!m && m.primary.some((x) => muscles.includes(x));
  });
}

/** The best exercise for a slot: in the day's kit, or failing that with bodyweight added; null if nothing fits. */
function pick(area: BodyArea, patterns: string[], ctx: PickContext): Exercise | null {
  for (const kit of [ctx.kit, [...new Set([...ctx.kit, 'bodyweight' as EquipmentKind])]]) {
    const pool = candidates(area, patterns, kit, ctx.prefs).filter((e) => !ctx.usedToday.has(e.id));
    if (pool.length === 0) continue;
    return pool.sort((a, b) => score(b, area, ctx) - score(a, area, ctx) || a.id.localeCompare(b.id))[0];
  }
  return null;
}

// --- The plan --------------------------------------------------------------------------------------------

export interface BuiltDay {
  day: Weekday;
  name: string;
  location: 'gym' | 'home';
  exercises: Exercise[];
  /** The areas this day trains, and the sets each gets. */
  areas: { area: BodyArea; sets: number }[];
  /** Which area each exercise was chosen for — a leg press is there for legs, a hip thrust for glutes. */
  areaOf: Record<string, BodyArea>;
  minutes: number;
}

export interface BuiltPlan {
  days: BuiltDay[];
  /** Per area: how often and how much, as actually scheduled. */
  summary: { area: BodyArea; timesPerWeek: number; sets: number }[];
  /** Where the plan couldn't do exactly what was asked, and why. */
  notes: string[];
}

/**
 * A week of training built from someone's answers, rather than picked from a shelf.
 *
 * 1. Each body area gets a weekly number of working sets from experience and emphasis.
 * 2. It's trained the number of times asked for, or by default twice a week (once, with one day).
 * 3. Those sessions are spread over the strength days: as far apart as possible for the same area,
 *    evening out how much each day carries, and keeping areas that work together (chest with
 *    shoulders, back with arms, legs with glutes) on the same day.
 * 4. Each area's session is filled slot by slot — a press then a fly for chest, a squat then a
 *    hinge for legs — choosing from the kit available where that day is trained, favouring
 *    favourite exercises and kit, the experience level and variety across the week.
 * 5. Days are cut to the session length (rests first, then accessories, as "short on time" does),
 *    and cardio goes on its days: alone on a rest day, or after the lifting.
 */
export function buildPlan(prefs: TrainingPrefs): BuiltPlan {
  const notes: string[] = [];
  const strengthDays = [...new Set(prefs.strengthDays)].sort((a, b) => dayIndex(a) - dayIndex(b));
  const n = strengthDays.length;

  // 1–2. Volume and frequency.
  const wanted = BODY_AREAS.map(({ id }) => {
    const f = prefs.areas[id].frequency;
    let times = f === 'auto' ? Math.min(n, 2) : f;
    if (times > n) {
      notes.push(`${label(id)} is set to ${times}× a week, but there ${n === 1 ? 'is 1 training day' : `are ${n} training days`}, so ${n}×.`);
      times = n;
    }
    return { area: id, times, sets: times > 0 ? weeklySets(id, prefs) : 0 };
  }).filter((w) => w.times > 0 && n > 0);

  // 3. Lay out a split for the number of days, then put each area's sessions on days that suit
  //    it — as far apart as possible, evening out the load. An area asked for more often than its
  //    kind of day comes round spills onto the others.
  const types = SPLITS[Math.min(n, 7)] ?? [];
  const typeOf = new Map<Weekday, DayType>(strengthDays.map((d, i) => [d, types[i] ?? 'full']));
  const load = new Map<Weekday, number>(strengthDays.map((d) => [d, 0]));
  const onDay = new Map<Weekday, { area: BodyArea; sets: number }[]>(strengthDays.map((d) => [d, []]));
  const order = [...wanted].sort((a, b) => b.times - a.times || b.sets - a.sets);
  for (const w of order) {
    const perSession = Math.max(1, Math.round(w.sets / w.times));
    const chosen: Weekday[] = [];
    for (let k = 0; k < w.times; k++) {
      const best = strengthDays
        .filter((d) => !chosen.includes(d))
        .map((d) => {
          const gap = chosen.length ? Math.min(...chosen.map((c) => circularGap(c, d))) : 7;
          const fits = ADMITS[typeOf.get(d)!].includes(FAMILY[w.area]);
          return { d, s: (fits ? 40 : 0) + Math.min(gap, 3) * 10 - load.get(d)! * 0.6 };
        })
        .sort((a, b) => b.s - a.s || dayIndex(a.d) - dayIndex(b.d))[0];
      chosen.push(best.d);
      onDay.get(best.d)!.push({ area: w.area, sets: perSession });
      load.set(best.d, load.get(best.d)! + perSession);
    }
  }

  // 4–5. Fill each day.
  const usedThisWeek = new Set<string>();
  const cardioExercise = findExercise(prefs.cardio.activity) ?? findExercise('incline-walk')!;
  const cardioFor = (): Exercise => ({ ...cardioExercise, notes: `${prefs.cardio.minutes} min` });
  const days: BuiltDay[] = [];

  for (const day of strengthDays) {
    const location: 'gym' | 'home' = prefs.homeDays.includes(day) ? 'home' : 'gym';
    const kit = location === 'home' ? prefs.homeKit : prefs.gymKit;
    const ctx: PickContext = { prefs, kit: kit.length ? kit : ['bodyweight'], usedThisWeek, usedToday: new Set() };
    const areas = onDay.get(day)!;
    const chosen: Exercise[] = [];
    const areaOf: Record<string, BodyArea> = {};
    for (const { area, sets } of areas) {
      const slots = SLOTS[area];
      const count = Math.min(slots.length, Math.max(1, Math.round(sets / 3)));
      const picked: Exercise[] = [];
      for (const slot of slots) {
        if (picked.length >= count) break;
        const e = pick(area, slot, ctx);
        if (!e) continue;
        picked.push(e);
        ctx.usedToday.add(e.id);
      }
      if (picked.length === 0) {
        notes.push(`Nothing in the ${location} kit trains ${label(area).toLowerCase()} on ${day}, so it's left out that day.`);
        continue;
      }
      // Share the area's sets between its exercises: 7 over 2 is 4 and 3. Three is the floor —
      // fewer is barely worth walking to the machine for — and five the ceiling.
      picked.forEach((e, i) => {
        const share = Math.floor(sets / picked.length) + (i < sets % picked.length ? 1 : 0);
        chosen.push({ ...e, sets: Math.min(5, Math.max(sets < 3 ? 2 : 3, share)) });
        areaOf[e.id] = area;
      });
    }
    // To fit the time, accessories are cut from the end — so what was asked for by name ("abs 3×
    // a week") goes ahead of the rest and is cut last. Then the kept ones are put in training
    // order: main lifts first, while fresh; core last.
    const asked = (e: Exercise) => prefs.areas[areaOf[e.id]]?.frequency !== 'auto';
    const priority = [...chosen].sort((a, b) => rank(a) - rank(b) || Number(asked(b)) - Number(asked(a)));
    const trimOrder = [...priority.filter((e) => isMainLift(e)), ...priority.filter((e) => !isMainLift(e) && asked(e)), ...priority.filter((e) => !isMainLift(e) && !asked(e))];
    const withCardio = prefs.cardio.days.includes(day);
    const budget = Math.max(20, prefs.sessionMinutes - (withCardio ? prefs.cardio.minutes : 0));
    const fit = fitToTime(trimOrder, budget);
    const keptExercises = [...fit.exercises].sort((a, b) => rank(a) - rank(b));
    for (const e of keptExercises) usedThisWeek.add(e.id);
    const exercises = withCardio ? [...keptExercises, cardioFor()] : keptExercises;
    const kept = areas
      .map((a) => ({ area: a.area, sets: fit.exercises.filter((e) => areaOf[e.id] === a.area).reduce((t, e) => t + (e.sets ?? 0), 0) }))
      .filter((a) => a.sets > 0);
    days.push({ day, name: nameFor(kept.map((a) => a.area), location), location, exercises, areas: kept, areaOf, minutes: estimateMinutes(exercises) });
  }

  // Cardio on days without lifting.
  for (const day of prefs.cardio.days) {
    if (strengthDays.includes(day)) continue;
    const exercises = [cardioFor()];
    days.push({ day, name: `Cardio · ${prefs.cardio.minutes} min`, location: prefs.homeDays.includes(day) ? 'home' : 'gym', exercises, areas: [], areaOf: {}, minutes: estimateMinutes(exercises) });
  }
  days.sort((a, b) => dayIndex(a.day) - dayIndex(b.day));
  disambiguate(days);

  // Say so when the time limit cost an area a session.
  for (const w of wanted) {
    const got = days.filter((d) => d.areas.some((a) => a.area === w.area)).length;
    if (got >= w.times) continue;
    const what = label(w.area).toLowerCase();
    notes.push(
      got === 0
        ? `${prefs.sessionMinutes}-minute sessions leave no room for ${what}. Longer sessions, another day or less cardio would fit it.`
        : `To fit ${prefs.sessionMinutes}-minute sessions, ${what} is trained ${got}× a week instead of ${w.times}×. Longer sessions, another day or less cardio would fit it.`,
    );
  }

  const summary = BODY_AREAS.map(({ id }) => {
    const sessions = days.filter((d) => d.areas.some((a) => a.area === id));
    const sets = sessions.reduce((t, d) => t + d.areas.find((a) => a.area === id)!.sets, 0);
    return { area: id, timesPerWeek: sessions.length, sets };
  }).filter((x) => x.timesPerWeek > 0);
  return { days, summary, notes };
}

function label(area: BodyArea): string {
  return BODY_AREAS.find((a) => a.id === area)!.label;
}

function circularGap(a: Weekday, b: Weekday): number {
  const d = Math.abs(dayIndex(a) - dayIndex(b));
  return Math.min(d, 7 - d);
}

function rank(e: Exercise): number {
  const m = musclesFor(e);
  if (m?.primary.every((x) => x === 'abs' || x === 'obliques')) return 3;
  return isMainLift(e) ? 0 : 1;
}

/** Named by what's in it: Push, Pull, Legs, Upper, Lower or Full body — and where. */
function nameFor(areas: BodyArea[], location: 'gym' | 'home'): string {
  const fam = new Set(areas.map((a) => FAMILY[a]).filter((f) => f !== 'core'));
  let name: string;
  if (fam.size === 0) name = areas.length ? 'Core' : 'Workout';
  else if (fam.size === 1) name = fam.has('push') ? 'Push' : fam.has('pull') ? 'Pull' : 'Legs';
  else if (!fam.has('lower')) name = 'Upper body';
  else name = 'Full body';
  return location === 'home' ? `${name} · Home` : name;
}

/** Two "Push" days become "Push A" and "Push B". */
function disambiguate(days: BuiltDay[]): void {
  const counts = new Map<string, number>();
  for (const d of days) counts.set(d.name, (counts.get(d.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const d of days) {
    if ((counts.get(d.name) ?? 0) < 2 || d.name.startsWith('Cardio')) continue;
    const i = seen.get(d.name) ?? 0;
    seen.set(d.name, i + 1);
    const [base, where] = d.name.split(' · ');
    d.name = `${base} ${String.fromCharCode(65 + i)}${where ? ` · ${where}` : ''}`;
  }
}

/** The activePlan id for a plan made by the builder rather than taken from a template. */
export const CUSTOM_PLAN_ID = 'custom';
