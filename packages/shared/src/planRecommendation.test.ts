import { describe, expect, it } from 'vitest';
import { recommendPlan } from './planRecommendation';
import type { Profile } from './types';

const profile = (extra: Partial<Profile>): Profile => ({
  name: 'Sam', age: 30, sex: 'male', heightCm: 180, weightKg: 80, goal: 'build_muscle', timeframeWeeks: 12, expectations: '',
  activityLevel: 'moderate', preferredDaysPerWeek: 3, unitSystem: 'metric', createdAt: '2026-01-01T00:00:00Z', ...extra,
});

describe('recommendPlan', () => {
  it('someone who trains in a gym gets a gym plan', () => {
    expect(recommendPlan(profile({})).template.id).toBe('full-body');
    expect(recommendPlan(profile({ trainingStyle: 'gym', preferredDaysPerWeek: 4 })).template.id).toBe('upper-lower');
  });
  it('calisthenics gets a calisthenics plan, by days available', () => {
    expect(recommendPlan(profile({ trainingStyle: 'calisthenics' })).template.id).toBe('calisthenics-foundations');
    expect(recommendPlan(profile({ trainingStyle: 'calisthenics', preferredDaysPerWeek: 4 })).template.id).toBe('calisthenics-skills');
  });
  it('at home: the bodyweight plan or a calisthenics one — never a barbell plan', () => {
    const t = recommendPlan(profile({ trainingStyle: 'home', goal: 'lose_fat' })).template;
    expect(['home-bodyweight', 'calisthenics-foundations']).toContain(t.id);
  });
  it('where they train wins over the goal', () => {
    // No calisthenics plan is for endurance; a calisthenics plan is still better than a gym one.
    expect(recommendPlan(profile({ trainingStyle: 'calisthenics', goal: 'improve_endurance' })).template.style).toBe('calisthenics');
  });
});
