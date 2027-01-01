import type { DailyTargets, FoodEntry, Profile, ScheduledWorkout, SleepEntry, StepsEntry, WeightEntry, WorkoutLogEntry } from './types';
import { GOAL_LABELS, ACTIVITY_LABELS, addDaysISO, parseISODate } from './calc';
import { workingSets } from './sets';
import { readyWhen, recoveryMap } from './recovery';

export interface CoachContextInput {
  today: string;
  profile: Profile;
  targets: DailyTargets;
  schedule: ScheduledWorkout[];
  workouts: WorkoutLogEntry[];
  food: FoodEntry[];
  sleep: SleepEntry[];
  steps: StepsEntry[];
  weights: WeightEntry[];
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * What the coach knows about the person, as compact text: who they are, their targets, the plan
 * (with exercise ids, so changes can name them), the last two weeks of training, and recent
 * food, sleep, steps and weight. Kept short — it goes with a message whenever it has changed.
 */
export function coachContext(c: CoachContextInput): string {
  const p = c.profile;
  const weekday = parseISODate(c.today).toLocaleDateString('en-US', { weekday: 'long' });
  const lines: string[] = [];
  lines.push(`Today: ${weekday} ${c.today}. Units: ${p.unitSystem === 'imperial' ? 'imperial (lb, mi)' : 'metric (kg, km)'}; data below is in kg/km.`);
  lines.push(
    `Person: age ${p.age}, ${p.sex}, ${p.heightCm} cm, ${p.weightKg} kg. Goal: ${GOAL_LABELS[p.goal]}` +
      `${p.targetWeightKg ? `, target ${p.targetWeightKg} kg` : ''} over ${p.timeframeWeeks} weeks. Activity: ${ACTIVITY_LABELS[p.activityLevel]}. ` +
      `Trains ${p.preferredDaysPerWeek} days/week${p.trainingStyle ? `, style: ${p.trainingStyle}` : ''}${p.trainingPrefs ? `, experience: ${p.trainingPrefs.experience}, sessions ~${p.trainingPrefs.sessionMinutes} min` : ''}.` +
      `${p.diet && p.diet !== 'anything' ? ` Diet: ${p.diet}.` : ''}${p.allergies?.length ? ` Allergies: ${p.allergies.join(', ')}.` : ''}`,
  );
  if (p.expectations) lines.push(`In their words: "${p.expectations.slice(0, 200)}"`);
  lines.push(`Daily targets: ${c.targets.calories} kcal, protein ${c.targets.proteinG} g, carbs ${c.targets.carbsG} g, fat ${c.targets.fatG} g.`);

  lines.push('Plan (day: session — exercise_id (name) sets×reps, rest):');
  const plan = [...c.schedule].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day));
  for (const d of DAYS) {
    const s = plan.find((w) => w.day === d);
    lines.push(s ? `- ${d}: ${s.name} — ${s.exercises.map((e) => `${e.id} (${e.name}) ${e.sets ?? 3}×${e.reps ?? '?'}${e.restSec ? `, ${e.restSec}s` : ''}`).join('; ')}` : `- ${d}: rest`);
  }

  const since = addDaysISO(c.today, -14);
  const recent = c.workouts.filter((w) => w.date >= since && w.date <= c.today).sort((a, b) => a.date.localeCompare(b.date));
  lines.push(`Last 14 days: ${recent.length} sessions.`);
  for (const w of recent) {
    const lifts = (w.exerciseLogs ?? [])
      .map((e) => {
        const sets = workingSets(e.sets);
        if (!sets.length) return null;
        const top = Math.max(...sets.map((s) => s.weightKg));
        return `${e.exerciseId} ${top > 0 ? `${top}×` : ''}${sets.filter((s) => s.weightKg === top).map((s) => s.reps).join(',')}`;
      })
      .filter(Boolean);
    const cardio = (w.cardio ?? []).map((x) => `${x.activity} ${x.durationMin} min${x.distanceKm ? ` ${x.distanceKm} km` : ''}`);
    lines.push(`- ${w.date} ${w.workoutName}, ${w.durationMin} min${w.feel ? `, felt ${w.feel}/5` : ''}: ${[...lifts, ...cardio].join('; ') || '—'}`);
  }

  const tired = recoveryMap(c.workouts, c.sleep, c.today).filter((r) => r.status !== 'ready');
  if (tired.length) lines.push(`Still recovering (estimate): ${tired.map((r) => `${r.label.toLowerCase()} (${readyWhen(r, c.today)})`).join(', ')}.`);

  const week = addDaysISO(c.today, -7);
  const days = new Map<string, { kcal: number; protein: number }>();
  for (const f of c.food.filter((f) => f.date > week && f.date < c.today)) {
    const d = days.get(f.date) ?? { kcal: 0, protein: 0 };
    d.kcal += f.calories * f.quantity;
    d.protein += f.proteinG * f.quantity;
    days.set(f.date, d);
  }
  const todayFood = c.food.filter((f) => f.date === c.today);
  lines.push(
    days.size
      ? `Food, last 7 days: logged ${days.size} days, average ${Math.round(avg([...days.values()].map((d) => d.kcal)))} kcal and ${Math.round(avg([...days.values()].map((d) => d.protein)))} g protein.`
      : 'Food: nothing logged in the last 7 days.',
  );
  if (todayFood.length) lines.push(`Today so far: ${Math.round(todayFood.reduce((t, f) => t + f.calories * f.quantity, 0))} kcal, ${Math.round(todayFood.reduce((t, f) => t + f.proteinG * f.quantity, 0))} g protein.`);
  const sleep = c.sleep.filter((s) => s.date > week && s.hours > 0);
  if (sleep.length) lines.push(`Sleep, last 7 days: ${r1(avg(sleep.map((s) => s.hours)))} h average over ${sleep.length} nights; last night ${c.sleep.find((s) => s.date === c.today)?.hours ?? '?'} h.`);
  const steps = c.steps.filter((s) => s.date > week && s.steps > 0);
  if (steps.length) lines.push(`Steps, last 7 days: ${Math.round(avg(steps.map((s) => s.steps)))} a day.`);
  const weights = c.weights.filter((w) => w.date >= addDaysISO(c.today, -30)).sort((a, b) => a.date.localeCompare(b.date));
  if (weights.length >= 2) {
    const first = weights[0];
    const last = weights.at(-1)!;
    const weeks = Math.max(1, (parseISODate(last.date).getTime() - parseISODate(first.date).getTime()) / 6.048e8);
    lines.push(`Weight, last 30 days: ${first.weightKg} → ${last.weightKg} kg (${r1((last.weightKg - first.weightKg) / weeks)} kg/week).`);
  }
  return lines.join('\n');
}
