import type { WorkoutPlanTemplate } from '../types';
import { EXERCISE_LIBRARY, findExercise } from './exercises';

function ex(id: string) {
  const e = findExercise(id);
  if (!e) throw new Error(`Unknown exercise id: ${id}`);
  return e;
}

export const PLAN_TEMPLATES: WorkoutPlanTemplate[] = [
  {
    id: 'upper-lower',
    name: 'Upper / Lower Split',
    split: 'Upper / Lower',
    description: 'A balanced 4-day split alternating upper and lower body — great for strength and hypertrophy with solid recovery time.',
    daysPerWeek: 4,
    weeks: 10,
    goals: ['build_muscle', 'maintain', 'general_health'],
    days: [
      { label: 'Day 1', focus: 'Upper Body (Strength)', exercises: [ex('bench-press'), ex('barbell-row'), ex('ohp'), ex('pull-up'), ex('barbell-curl')] },
      { label: 'Day 2', focus: 'Lower Body (Strength)', exercises: [ex('squat'), ex('rdl'), ex('leg-press'), ex('calf-raise'), ex('plank')] },
      { label: 'Day 3', focus: 'Upper Body (Hypertrophy)', exercises: [ex('incline-db-press'), ex('lat-pulldown'), ex('lateral-raise'), ex('tricep-pushdown'), ex('hammer-curl')] },
      { label: 'Day 4', focus: 'Lower Body (Hypertrophy)', exercises: [ex('hip-thrust'), ex('lunge'), ex('leg-curl'), ex('calf-raise'), ex('russian-twist')] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    split: 'Push / Pull / Legs',
    description: 'A classic 6-day (or 3-day repeated) split grouping muscles by movement pattern — high volume for serious muscle growth.',
    daysPerWeek: 6,
    weeks: 10,
    goals: ['build_muscle'],
    days: [
      { label: 'Day 1', focus: 'Push (Chest, Shoulders, Triceps)', exercises: [ex('bench-press'), ex('ohp'), ex('incline-db-press'), ex('lateral-raise'), ex('tricep-pushdown')] },
      { label: 'Day 2', focus: 'Pull (Back, Biceps)', exercises: [ex('deadlift'), ex('pull-up'), ex('barbell-row'), ex('face-pull'), ex('barbell-curl')] },
      { label: 'Day 3', focus: 'Legs', exercises: [ex('squat'), ex('rdl'), ex('leg-press'), ex('leg-curl'), ex('calf-raise')] },
      { label: 'Day 4', focus: 'Push (Volume)', exercises: [ex('dips'), ex('incline-db-press'), ex('lateral-raise'), ex('tricep-pushdown')] },
      { label: 'Day 5', focus: 'Pull (Volume)', exercises: [ex('barbell-row'), ex('lat-pulldown'), ex('face-pull'), ex('hammer-curl')] },
      { label: 'Day 6', focus: 'Legs (Volume)', exercises: [ex('hip-thrust'), ex('lunge'), ex('leg-curl'), ex('calf-raise')] },
    ],
  },
  {
    id: 'full-body',
    name: 'Full Body 3-Day',
    split: 'Full Body',
    description: 'Efficient full-body sessions 3x/week — ideal for beginners or anyone with limited gym time who still wants complete coverage.',
    daysPerWeek: 3,
    weeks: 8,
    goals: ['general_health', 'maintain', 'lose_fat', 'build_muscle'],
    days: [
      { label: 'Day 1', focus: 'Full Body A', exercises: [ex('squat'), ex('bench-press'), ex('barbell-row'), ex('plank')] },
      { label: 'Day 2', focus: 'Full Body B', exercises: [ex('deadlift'), ex('ohp'), ex('pull-up'), ex('russian-twist')] },
      { label: 'Day 3', focus: 'Full Body C', exercises: [ex('leg-press'), ex('incline-db-press'), ex('lat-pulldown'), ex('hanging-leg-raise')] },
    ],
  },
  {
    id: 'bro-split',
    name: 'Classic Bodybuilding Split',
    split: 'Bro Split',
    description: 'One muscle group per day across 5 days — maximum focused volume per body part, popular for dedicated hypertrophy training.',
    daysPerWeek: 5,
    weeks: 10,
    goals: ['build_muscle'],
    days: [
      { label: 'Day 1', focus: 'Chest', exercises: [ex('bench-press'), ex('incline-db-press'), ex('dips'), ex('push-up')] },
      { label: 'Day 2', focus: 'Back', exercises: [ex('deadlift'), ex('pull-up'), ex('barbell-row'), ex('lat-pulldown')] },
      { label: 'Day 3', focus: 'Shoulders', exercises: [ex('ohp'), ex('lateral-raise'), ex('face-pull')] },
      { label: 'Day 4', focus: 'Legs', exercises: [ex('squat'), ex('rdl'), ex('leg-press'), ex('calf-raise')] },
      { label: 'Day 5', focus: 'Arms & Core', exercises: [ex('barbell-curl'), ex('tricep-pushdown'), ex('hammer-curl'), ex('plank')] },
    ],
  },
  {
    id: 'home-bodyweight',
    name: 'Home Bodyweight Plan',
    split: 'Full Body (No Equipment)',
    description: 'No gym, no problem — a 3-day bodyweight-only routine you can do anywhere.',
    daysPerWeek: 3,
    weeks: 8,
    goals: ['general_health', 'lose_fat', 'maintain'],
    style: 'home',
    days: [
      { label: 'Day 1', focus: 'Push & Core', exercises: [ex('push-up'), ex('dips'), ex('plank'), ex('burpee')] },
      { label: 'Day 2', focus: 'Pull & Legs', exercises: [ex('pull-up'), ex('lunge'), ex('russian-twist')] },
      { label: 'Day 3', focus: 'Conditioning', exercises: [ex('burpee'), ex('jump-rope'), ex('hanging-leg-raise'), ex('running')] },
    ],
  },
  {
    id: 'calisthenics-foundations',
    name: 'Calisthenics Foundations',
    split: 'Full Body (Calisthenics)',
    description:
      'Bodyweight strength from the ground up, 3 days a week: push-ups, rows, dips, squats and core, with a pull-up bar and a low bar. Each exercise moves up to its next variation once you own it.',
    daysPerWeek: 3,
    weeks: 8,
    goals: ['general_health', 'build_muscle', 'lose_fat', 'maintain'],
    style: 'calisthenics',
    days: [
      { label: 'Day 1', focus: 'Full Body A', exercises: [ex('incline-push-up'), ex('australian-row'), ex('air-squat'), ex('pike-push-up'), ex('hollow-body-hold')] },
      { label: 'Day 2', focus: 'Full Body B', exercises: [ex('negative-pull-up'), ex('negative-dip'), ex('split-squat'), ex('single-leg-glute-bridge'), ex('hanging-knee-raise')] },
      { label: 'Day 3', focus: 'Full Body C', exercises: [ex('push-up'), ex('scapular-pull-up'), ex('australian-row'), ex('assisted-pistol-squat'), ex('plank')] },
    ],
  },
  {
    id: 'calisthenics-skills',
    name: 'Calisthenics Strength & Skills',
    split: 'Push / Pull / Legs & Skills',
    description:
      'For when the basics are solid: 4 days of harder variations plus skill work — handstand, L-sit, front lever and the muscle-up. Needs a pull-up bar and parallel bars.',
    daysPerWeek: 4,
    weeks: 10,
    goals: ['build_muscle', 'maintain', 'general_health'],
    style: 'calisthenics',
    days: [
      { label: 'Day 1', focus: 'Push & Handstand', exercises: [ex('wall-handstand-hold'), ex('dips'), ex('diamond-push-up'), ex('pike-push-up'), ex('tuck-l-sit')] },
      { label: 'Day 2', focus: 'Pull & Front Lever', exercises: [ex('tuck-front-lever'), ex('pull-up'), ex('chest-to-bar-pull-up'), ex('australian-row'), ex('hanging-leg-raise')] },
      { label: 'Day 3', focus: 'Legs & Core', exercises: [ex('pistol-squat'), ex('nordic-curl'), ex('single-leg-glute-bridge'), ex('single-leg-calf-raise'), ex('hollow-body-hold')] },
      { label: 'Day 4', focus: 'Skills & Muscle-up', exercises: [ex('negative-muscle-up'), ex('straight-bar-dip'), ex('planche-lean'), ex('archer-push-up'), ex('toes-to-bar')] },
    ],
  },
  {
    id: 'cardio-conditioning',
    name: 'Cardio & Conditioning',
    split: 'Endurance',
    description: 'Built for endurance and fat-loss goals — mixes steady-state and interval work with light full-body strength.',
    daysPerWeek: 4,
    weeks: 8,
    goals: ['lose_fat', 'improve_endurance'],
    days: [
      { label: 'Day 1', focus: 'Steady Cardio', exercises: [ex('running')] },
      { label: 'Day 2', focus: 'Full Body Strength', exercises: [ex('squat'), ex('push-up'), ex('barbell-row'), ex('plank')] },
      { label: 'Day 3', focus: 'HIIT Intervals', exercises: [ex('burpee'), ex('jump-rope'), ex('kettlebell-swing')] },
      { label: 'Day 4', focus: 'Active Recovery / Core', exercises: [ex('plank'), ex('russian-twist'), ex('hanging-leg-raise')] },
    ],
  },
];

export { EXERCISE_LIBRARY };
