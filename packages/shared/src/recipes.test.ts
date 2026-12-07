import { describe, expect, it } from 'vitest';
import { RECIPES } from './data/recipes';
import { INGREDIENTS, INGREDIENT_BY_ID } from './data/ingredients';
import { allergenLine, fitsDiet, mealBudget, needsHalalMeat, recipeAllowed, recipeAsFood, recipeNutrition, suggestRecipes } from './recipes';
import { DIETS } from './diet';

const byId = (id: string) => RECIPES.find((r) => r.id === id)!;

describe('ingredient data', () => {
  it('agrees with the Atwater factors, so a typo fails here', () => {
    for (const { id, per100g: p } of INGREDIENTS) {
      const fromMacros = p.proteinG * 4 + p.carbsG * 4 + p.fatG * 9;
      expect(Math.abs(fromMacros - p.calories), id).toBeLessThanOrEqual(Math.max(15, p.calories * 0.12));
    }
  });
  it('has unique ids', () => {
    expect(new Set(INGREDIENTS.map((x) => x.id)).size).toBe(INGREDIENTS.length);
  });
});

describe('recipe library', () => {
  it('is well formed: unique ids, known ingredients, steps, servings', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (const r of RECIPES) {
      expect(r.steps.length, r.id).toBeGreaterThan(0);
      expect(r.servings, r.id).toBeGreaterThanOrEqual(1);
      expect(r.meals.length, r.id).toBeGreaterThan(0);
      for (const ing of r.ingredients) expect(INGREDIENT_BY_ID[ing.id], `${r.id}: ${ing.id}`).toBeDefined();
    }
  });

  it('gives every diet at least two choices for each main meal', () => {
    for (const diet of DIETS) {
      for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
        const n = RECIPES.filter((r) => r.meals.includes(meal) && fitsDiet(r, diet)).length;
        expect(n, `${diet} ${meal}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keeps servings to sensible sizes', () => {
    for (const r of RECIPES) {
      const kcal = recipeNutrition(r).calories;
      expect(kcal, r.id).toBeGreaterThan(80);
      expect(kcal, r.id).toBeLessThan(800);
    }
  });
});

describe('recipeNutrition', () => {
  it('adds up the ingredients, per serving', () => {
    // 250 g yogurt + 100 g blueberries + 15 g almonds + 10 g honey.
    expect(recipeNutrition(byId('greek-yogurt-bowl'))).toEqual({ calories: 322, proteinG: 29.4, carbsG: 35, fatG: 8.8 });
  });
  it('divides by the servings', () => {
    const r = byId('chicken-rice-broccoli');
    const whole = recipeNutrition({ ...r, servings: 1 }).calories;
    expect(recipeNutrition(r).calories).toBe(Math.round(whole / 4));
  });
});

describe('diet and allergies', () => {
  it('vegetarian and vegan rule out what they should', () => {
    expect(fitsDiet(byId('chicken-fajitas'), 'vegetarian')).toBe(false);
    expect(fitsDiet(byId('veggie-feta-omelette'), 'vegetarian')).toBe(true);
    expect(fitsDiet(byId('veggie-feta-omelette'), 'vegan')).toBe(false);
    expect(fitsDiet(byId('greek-yogurt-bowl'), 'vegan')).toBe(false); // dairy and honey
    expect(fitsDiet(byId('tofu-scramble'), 'vegan')).toBe(true);
  });
  it('pescatarian keeps fish and seafood', () => {
    expect(fitsDiet(byId('garlic-prawn-pasta'), 'pescatarian')).toBe(true);
    expect(fitsDiet(byId('turkey-chilli'), 'pescatarian')).toBe(false);
  });
  it('halal allows meat, flagged to be halal', () => {
    expect(fitsDiet(byId('beef-bolognese'), 'halal')).toBe(true);
    expect(needsHalalMeat(byId('beef-bolognese'))).toBe(true);
    expect(needsHalalMeat(byId('salmon-sweet-potato'))).toBe(false);
  });
  it('an allergy rules out every recipe with it, from any ingredient', () => {
    expect(recipeAllowed(byId('pb-banana-toast'), { allergies: ['peanuts'] })).toBe(false);
    expect(recipeAllowed(byId('egg-fried-rice'), { allergies: ['soy'] })).toBe(false); // soy sauce
    expect(recipeAllowed(byId('protein-overnight-oats'), { allergies: ['gluten'] })).toBe(false); // oats
    expect(RECIPES.filter((r) => recipeAllowed(r, { allergies: ['sesame'] })).some((r) => r.id === 'hummus-veg-sticks')).toBe(false);
  });
  it('says what a recipe contains', () => {
    expect(allergenLine(byId('pb-banana-shake'))).toBe('Contains dairy, peanuts');
    expect(allergenLine(byId('red-lentil-soup'))).toBeNull();
  });
});

describe('mealBudget', () => {
  it('a meal’s usual share of the day, never more than what’s left', () => {
    expect(mealBudget('breakfast', 2400, 2400)).toBe(600);
    expect(mealBudget('lunch', 2400, 500)).toBe(500);
  });
  it('dinner takes whatever is left', () => {
    expect(mealBudget('dinner', 2400, 900)).toBe(900);
  });
  it('nothing when nothing is left', () => {
    expect(mealBudget('snack', 2400, 60)).toBeNull();
  });
});

describe('suggestRecipes', () => {
  const base = { meal: 'dinner' as const, budgetKcal: 600, proteinLeft: 60, goal: 'build_muscle' as const };

  it('leads with recipes for the meal that fit the budget and bring protein', () => {
    const top = suggestRecipes(RECIPES, base)[0];
    expect(top.recipe.meals).toContain('dinner');
    expect(top.nutrition.proteinG).toBeGreaterThanOrEqual(35);
    expect(Math.abs(top.nutrition.calories - 600)).toBeLessThanOrEqual(150);
  });

  it('never suggests what the diet or allergies rule out', () => {
    const s = suggestRecipes(RECIPES, { ...base, meal: 'breakfast', budgetKcal: 500, diet: 'vegan', allergies: ['peanuts'] }, 20);
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => fitsDiet(x.recipe, 'vegan') && !x.recipe.ingredients.some((i) => i.id === 'peanut-butter'))).toBe(true);
    expect(s[0].recipe.id).toBe('tofu-scramble');
  });

  it('pushes down something eaten this week', () => {
    const first = suggestRecipes(RECIPES, base)[0].recipe;
    const again = suggestRecipes(RECIPES, { ...base, recent: [{ name: first.name }] });
    expect(again[0].recipe.id).not.toBe(first.id);
  });

  it('pushes down what is well over the budget', () => {
    const s = suggestRecipes(RECIPES, { ...base, meal: 'snack', budgetKcal: 200, proteinLeft: 20 });
    expect(s[0].nutrition.calories).toBeLessThanOrEqual(250);
  });

  it('says why', () => {
    const s = suggestRecipes(RECIPES, { ...base, meal: 'snack', budgetKcal: 230, proteinLeft: 20 });
    const ccb = s.find((x) => x.recipe.id === 'cottage-cheese-berries')!;
    expect(ccb.reasons).toEqual(['Fits your 230 kcal', '2 min']);
  });
});

describe('recipeAsFood', () => {
  it('logs as one serving with the recipe’s nutrition', () => {
    expect(recipeAsFood(byId('greek-yogurt-bowl'))).toEqual({
      name: 'Greek yogurt, berry & almond bowl', quantity: 1, servingLabel: 'serving', calories: 322, proteinG: 29.4, carbsG: 35, fatG: 8.8, source: 'manual',
    });
  });
});
