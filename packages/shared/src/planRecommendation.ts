import { PLAN_TEMPLATES } from './data/planTemplates';
import type { Profile, TrainingStyle, Weekday, WorkoutPlanTemplate } from './types';

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Spreads a plan's training days across the week instead of stacking them at the front.
 *
 * Assigning day i to weekday i put the 3-day full-body plan on Mon/Tue/Wed — three
 * consecutive full-body sessions with no recovery, which is both bad programming and enough
 * to trip the app's own overtraining nudge. Rounding i * 7 / count keeps the gaps even
 * (3 days → Mon/Wed/Sat, 4 → Mon/Wed/Fri/Sat, 6 → everything but Thursday). The step is
 * 7 / count ≥ 1 for any plan of 7 days or fewer, so the indices never collide.
 */
export function planWeekdays(dayCount: number): Weekday[] {
  const count = Math.min(dayCount, WEEKDAYS.length);
  return Array.from({ length: count }, (_, i) => WEEKDAYS[Math.round((i * WEEKDAYS.length) / count)]);
}

/** Which plans suit where someone trains. At home, calisthenics plans need only a bar. */
const STYLES_FOR: Record<TrainingStyle, TrainingStyle[]> = {
  gym: ['gym'],
  home: ['home', 'calisthenics'],
  calisthenics: ['calisthenics'],
};

export function recommendPlan(profile: Profile): { template: WorkoutPlanTemplate; reason: string } {
  const styles = STYLES_FOR[profile.trainingStyle ?? 'gym'];
  const fitsStyle = (t: WorkoutPlanTemplate) => styles.includes(t.style ?? 'gym');
  const fitsGoal = (t: WorkoutPlanTemplate) => t.goals.includes(profile.goal);
  // Where they train matters more than the goal: a gym plan is no use without a gym.
  const pool = [
    PLAN_TEMPLATES.filter((t) => fitsStyle(t) && fitsGoal(t)),
    PLAN_TEMPLATES.filter(fitsStyle),
    PLAN_TEMPLATES.filter(fitsGoal),
    PLAN_TEMPLATES,
  ].find((p) => p.length > 0)!;

  const best = pool.reduce((closest, t) => {
    const diff = Math.abs(t.daysPerWeek - profile.preferredDaysPerWeek);
    const closestDiff = Math.abs(closest.daysPerWeek - profile.preferredDaysPerWeek);
    return diff < closestDiff ? t : closest;
  }, pool[0]);

  const goalLabel = profile.goal.replace('_', ' ');
  const reason =
    best.daysPerWeek === profile.preferredDaysPerWeek
      ? `Matches your goal (${goalLabel}) and fits your ${profile.preferredDaysPerWeek} day/week availability exactly.`
      : `Best fit for your goal (${goalLabel}) — closest match to your ${profile.preferredDaysPerWeek} day/week availability at ${best.daysPerWeek} days/week.`;

  return { template: best, reason };
}
