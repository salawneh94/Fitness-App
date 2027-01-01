import type { Allergen, Diet } from '../diet';
import type { TrainingPrefs } from '../planBuilder';

export type Sex = 'male' | 'female' | 'other';

export type Goal = 'lose_fat' | 'maintain' | 'build_muscle' | 'improve_endurance' | 'general_health';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export type UnitSystem = 'metric' | 'imperial';

/** Where and how someone trains: it decides which plans are recommended. */
export type TrainingStyle = 'gym' | 'home' | 'calisthenics';

export interface Profile {
  name: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  targetWeightKg?: number;
  timeframeWeeks: number;
  expectations: string;
  activityLevel: ActivityLevel;
  preferredDaysPerWeek: number;
  unitSystem: UnitSystem;
  createdAt: string;
  /** The plan template being followed and when it started — what makes "week 3" possible. */
  activePlan?: { templateId: string; startedOn: string };
  /** How they eat — recipes and food suggestions follow it. Absent means no restriction. */
  diet?: Diet;
  /** Never suggested in a recipe. */
  allergies?: Allergen[];
  /** Absent means the gym — what every profile before the question was set up for. */
  trainingStyle?: TrainingStyle;
  /** The plan builder's last answers, so rebuilding starts from them. */
  trainingPrefs?: TrainingPrefs;
}

export interface WeightEntry {
  date: string; // ISO date
  weightKg: number;
}

export interface StepsEntry {
  date: string; // ISO date
  steps: number;
}

export interface SleepEntry {
  date: string; // ISO date
  hours: number;
}

export interface WaterEntry {
  date: string; // ISO date
  ml: number; // total for the day — stored in ml regardless of unit system
}

export type MeasurementKey = 'waistCm' | 'chestCm' | 'armsCm' | 'hipsCm' | 'thighsCm';

export interface BodyMeasurementEntry {
  date: string; // ISO date
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  hipsCm?: number;
  thighsCm?: number;
}

export interface Micronutrients {
  fiberG?: number;
  sugarG?: number;
  sodiumMg?: number;
  potassiumMg?: number;
  cholesterolMg?: number;
  vitaminAMcg?: number;
  vitaminCMg?: number;
  vitaminDMcg?: number;
  calciumMg?: number;
  ironMg?: number;
  vitaminB12Mcg?: number;
  magnesiumMg?: number;
  zincMg?: number;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodEntry {
  id: string;
  date: string; // ISO date (day)
  meal: MealType;
  name: string;
  brand?: string;
  quantity: number; // servings
  servingLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  micros?: Micronutrients;
  source: 'manual' | 'barcode' | 'search';
  barcode?: string;
  loggedAt: string;
}

export interface DailyTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export type ExerciseCategory =
  | 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core' | 'cardio' | 'full_body';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  equipment: string;
  videoUrl: string; // YouTube search fallback, used when videoId is absent or the embed fails
  videoId?: string; // Verified YouTube video ID, embedded in-app via ExerciseVideoModal
  sets?: number;
  reps?: string;
  /** Seconds of rest between sets, when set for this exercise in a plan; otherwise defaultRestSec. */
  restSec?: number;
  notes?: string;
}

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface ScheduledWorkout {
  id: string;
  day: Weekday;
  name: string;
  exercises: Exercise[];
}

/**
 * What a set was for. Working sets are the default and carry no `kind`. Warm-up sets are logged
 * but count for nothing — not volume, records or the next suggestion. Drop sets are real work,
 * done straight after a set with less weight, so they count as volume but don't steer progression.
 */
export type SetKind = 'warmup' | 'working' | 'drop';

export interface SetEntry {
  weightKg: number;
  reps: number;
  kind?: 'warmup' | 'drop';
}

export interface ExerciseLogEntry {
  exerciseId: string;
  exerciseName: string;
  sets: SetEntry[];
  /** The exercise it was supersetted with, done back to back. */
  supersetWith?: string;
}

export type CardioActivity = 'run' | 'walk' | 'cycle' | 'row' | 'swim' | 'other';

/** One stretch of cardio: what, how long, and (optionally) how far. Distance is stored in km. */
export interface CardioEntry {
  activity: CardioActivity;
  durationMin: number;
  distanceKm?: number;
}

export interface WorkoutLogEntry {
  id: string;
  date: string; // ISO date
  workoutName: string;
  durationMin: number;
  caloriesBurned?: number;
  notes?: string;
  exerciseLogs?: ExerciseLogEntry[];
  cardio?: CardioEntry[];
  /** How it felt, 1 (rough) to 5 (on fire), from the end-of-workout recap. */
  feel?: number;
  /** The check-in before it, when there was one. `light`: taken easier on purpose, so progress isn't judged on it. */
  readiness?: { score: number; sleep: 1 | 2 | 3; soreness: 1 | 2 | 3; energy: 1 | 2 | 3; light: boolean };
}

export interface WorkoutPlanTemplate {
  id: string;
  name: string;
  split: string; // e.g. "Upper/Lower", "Push/Pull/Legs"
  description: string;
  daysPerWeek: number;
  /**
   * How long the program is meant to run before changing it up. Most structured programs are
   * written as 8–12 week blocks; past that, the same stimulus stops producing much.
   */
  weeks: number;
  goals: Goal[]; // which profile goals this split suits best
  /** Where it's done. Absent means the gym. */
  style?: TrainingStyle;
  days: { label: string; focus: string; exercises: Exercise[] }[];
}

export interface ProgressPhoto {
  id: string;
  date: string; // ISO date
  note?: string;
  // The actual image blob lives in IndexedDB (see lib/photoStore.ts), keyed by this id.
}

export interface SavedMealItem {
  name: string;
  brand?: string;
  quantity: number;
  servingLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  micros?: Micronutrients;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: SavedMealItem[];
  createdAt: string;
}
