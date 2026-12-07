import type { Allergen, Diet } from './diet';
import { ALLERGEN_LABELS } from './diet';
import type { Recipe } from './data/recipes';
import type { Source } from './data/ingredients';
import { INGREDIENT_BY_ID } from './data/ingredients';
import type { FoodEntry, Goal, MealType } from './types';

export interface RecipeNutrition {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Per serving, from the ingredients. */
export function recipeNutrition(recipe: Recipe): RecipeNutrition {
  const total = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const { id, grams } of recipe.ingredients) {
    const ing = INGREDIENT_BY_ID[id];
    if (!ing) throw new Error(`Recipe ${recipe.id} uses unknown ingredient ${id}`);
    const f = grams / 100;
    total.calories += ing.per100g.calories * f;
    total.proteinG += ing.per100g.proteinG * f;
    total.carbsG += ing.per100g.carbsG * f;
    total.fatG += ing.per100g.fatG * f;
  }
  return {
    calories: Math.round(total.calories / recipe.servings),
    proteinG: round1(total.proteinG / recipe.servings),
    carbsG: round1(total.carbsG / recipe.servings),
    fatG: round1(total.fatG / recipe.servings),
  };
}

export function recipeAllergens(recipe: Recipe): Allergen[] {
  return [...new Set(recipe.ingredients.flatMap(({ id }) => INGREDIENT_BY_ID[id]?.allergens ?? []))];
}

function sources(recipe: Recipe): Set<Source> {
  return new Set(recipe.ingredients.map(({ id }) => INGREDIENT_BY_ID[id]?.source ?? 'plant'));
}

const NOT_IN: Record<Diet, Source[]> = {
  anything: [],
  vegetarian: ['meat', 'poultry', 'fish', 'shellfish'],
  vegan: ['meat', 'poultry', 'fish', 'shellfish', 'dairy', 'egg', 'honey'],
  pescatarian: ['meat', 'poultry'],
  // No recipe has pork or alcohol, so halal only asks that the meat is halal — see needsHalalMeat.
  halal: [],
};

export function fitsDiet(recipe: Recipe, diet: Diet = 'anything'): boolean {
  const s = sources(recipe);
  return !NOT_IN[diet].some((x) => s.has(x));
}

/** For a halal diet: this recipe has meat or poultry, so it should be halal-certified. */
export function needsHalalMeat(recipe: Recipe): boolean {
  const s = sources(recipe);
  return s.has('meat') || s.has('poultry');
}

/** Fits the diet and has none of the allergens. */
export function recipeAllowed(recipe: Recipe, who: { diet?: Diet; allergies?: Allergen[] }): boolean {
  const has = recipeAllergens(recipe);
  return fitsDiet(recipe, who.diet) && !(who.allergies ?? []).some((a) => has.includes(a));
}

/** "Contains: dairy, gluten" — always shown, so a label is never the only place to look. */
export function allergenLine(recipe: Recipe): string | null {
  const a = recipeAllergens(recipe);
  return a.length ? `Contains ${a.map((x) => ALLERGEN_LABELS[x].toLowerCase()).join(', ')}` : null;
}

/** Share of the day's calories a meal usually takes. Dinner takes whatever's left. */
const MEAL_SHARE: Record<MealType, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.35, snack: 0.12 };

/**
 * How many calories this meal should come to: its usual share of the day, but never more than
 * what's left — and at dinner, what's left. Null when nothing is left to spend.
 */
export function mealBudget(meal: MealType, targetKcal: number, leftKcal: number): number | null {
  if (leftKcal < 100) return null;
  const share = Math.round(targetKcal * MEAL_SHARE[meal]);
  return Math.round(meal === 'dinner' ? leftKcal : Math.min(share, leftKcal));
}

export interface RecipeSuggestion {
  recipe: Recipe;
  nutrition: RecipeNutrition;
  /** Why it's suggested, briefly: "Fits your 550 kcal", "42 g protein", "10 min". */
  reasons: string[];
}

/**
 * Recipes for right now, best first.
 *
 * Only what fits their diet and has none of their allergens. Then: recipes for this meal first;
 * close to the meal's calorie budget (and well over it pushed down); more protein per calorie for
 * anyone cutting or building; covering the protein still to eat today; quick ones nudged up; and
 * anything they've eaten in the last week nudged down, so the list doesn't go stale.
 */
export function suggestRecipes(
  recipes: Recipe[],
  ctx: {
    meal: MealType;
    budgetKcal: number | null;
    proteinLeft: number;
    goal: Goal;
    diet?: Diet;
    allergies?: Allergen[];
    /** Food entries from the last week or so, for variety. */
    recent?: Pick<FoodEntry, 'name'>[];
  },
  limit = 6,
): RecipeSuggestion[] {
  const recentNames = new Set((ctx.recent ?? []).map((f) => f.name.trim().toLowerCase()));
  const proteinFocus = ctx.goal === 'lose_fat' || ctx.goal === 'build_muscle';
  return recipes
    .filter((r) => recipeAllowed(r, ctx))
    .map((recipe) => {
      const n = recipeNutrition(recipe);
      let score = 0;
      const reasons: string[] = [];
      const forMeal = recipe.meals.indexOf(ctx.meal);
      if (forMeal >= 0) score += forMeal === 0 ? 3 : 2;
      if (ctx.budgetKcal) {
        const miss = Math.abs(n.calories - ctx.budgetKcal) / ctx.budgetKcal;
        score -= 2 * miss;
        if (n.calories > ctx.budgetKcal * 1.25) score -= 2;
        else if (miss <= 0.2) reasons.push(`Fits your ${ctx.budgetKcal} kcal`);
      }
      const proteinShare = (n.proteinG * 4) / Math.max(1, n.calories);
      if (proteinFocus) score += 3 * proteinShare;
      if (ctx.proteinLeft > 0) score += 1.5 * (Math.min(n.proteinG, ctx.proteinLeft) / ctx.proteinLeft);
      if (n.proteinG >= 25) reasons.push(`${Math.round(n.proteinG)} g protein`);
      if (recipe.minutes <= 15) {
        score += 0.3;
        reasons.push(`${recipe.minutes} min`);
      }
      if (recentNames.has(recipe.name.toLowerCase())) score -= 1;
      return { recipe, nutrition: n, reasons, score };
    })
    .sort((a, b) => b.score - a.score || a.recipe.minutes - b.recipe.minutes)
    .slice(0, limit)
    .map(({ score: _s, ...rest }) => rest);
}

/** A serving (or several) of a recipe, ready to log as a food. */
export function recipeAsFood(recipe: Recipe, servings = 1): Omit<FoodEntry, 'id' | 'loggedAt' | 'date' | 'meal'> {
  const n = recipeNutrition(recipe);
  return { name: recipe.name, quantity: servings, servingLabel: 'serving', calories: n.calories, proteinG: n.proteinG, carbsG: n.carbsG, fatG: n.fatG, source: 'manual' };
}
