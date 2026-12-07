import type { Exercise } from './types';
import type { Muscle } from './muscles';
import { musclesFor } from './muscles';

/** How people think of the body at the gym: a handful of groups, each a few muscles. */
export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio';

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string; muscles: Muscle[] }[] = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['lats', 'upper_back', 'lower_back'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['shoulders'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'legs', label: 'Legs & glutes', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  { id: 'cardio', label: 'Cardio', muscles: [] },
];

export type EquipmentKind = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'other';

export const EQUIPMENT_KINDS: { id: EquipmentKind; label: string }[] = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'cable', label: 'Cable' },
  { id: 'machine', label: 'Machine' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'other', label: 'Other' },
];

/** The kind of kit an exercise needs, from its equipment text: "Cable Machine" is a cable, not a machine. */
export function equipmentKind(equipment: string): EquipmentKind {
  const e = equipment.toLowerCase();
  if (e.includes('cable')) return 'cable';
  if (e.includes('barbell') || e.includes('ez-bar') || e.includes('t-bar')) return 'barbell';
  if (e.includes('dumbbell')) return 'dumbbell';
  if (e.includes('machine') || e.includes('treadmill') || e.includes('elliptical') || e.includes('stair') || e.includes('bike')) return 'machine';
  // Bars, rings, a wall or a box: what calisthenics is done on.
  if (/bodyweight|pull-up bar|dip bars|parallel bars|rings|low bar|wall|box|bench/.test(e) || e === 'none') return 'bodyweight';
  return 'other';
}

export interface BrowseFilter {
  group?: MuscleGroup | null;
  /** A single muscle within the group; overrides the group's set. */
  muscle?: Muscle | null;
  equipment?: EquipmentKind | null;
  query?: string;
}

export interface BrowseResult {
  /** Mainly works the chosen muscle(s) — or everything that matches, with no muscle chosen. */
  main: Exercise[];
  /** Works it as a helper. Only when a muscle or group is chosen. */
  also: Exercise[];
}

/**
 * The library, filtered the way people look for an exercise: a body part (or one muscle in it), the
 * kit they have, and words in the name. Alphabetical within each list; search matches every word
 * anywhere in the name or equipment, so "cable fly" finds "High-to-Low Cable Fly".
 */
export function browseExercises(library: Exercise[], f: BrowseFilter): BrowseResult {
  const words = (f.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const matchesText = (e: Exercise) => words.every((w) => `${e.name} ${e.equipment}`.toLowerCase().includes(w));
  const matchesKit = (e: Exercise) => !f.equipment || equipmentKind(e.equipment) === f.equipment;
  const pool = library.filter((e) => matchesText(e) && matchesKit(e)).sort((a, b) => a.name.localeCompare(b.name));

  if (f.group === 'cardio') return { main: pool.filter((e) => e.category === 'cardio'), also: [] };
  const targets: Muscle[] | null = f.muscle ? [f.muscle] : f.group ? MUSCLE_GROUPS.find((g) => g.id === f.group)!.muscles : null;
  if (!targets) return { main: pool, also: [] };

  const main: Exercise[] = [];
  const also: Exercise[] = [];
  for (const e of pool) {
    const m = musclesFor(e);
    if (!m) continue;
    if (m.primary.some((x) => targets.includes(x))) main.push(e);
    else if (m.secondary.some((x) => targets.includes(x))) also.push(e);
  }
  return { main, also };
}
