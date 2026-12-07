import type { Allergen } from '../diet';

/** What an ingredient comes from, for working out which diets it fits. */
export type Source = 'plant' | 'meat' | 'poultry' | 'fish' | 'shellfish' | 'dairy' | 'egg' | 'honey';

export interface Ingredient {
  id: string;
  name: string;
  /** Per 100 g, in the state the recipe weighs it (raw unless the name says otherwise). */
  per100g: { calories: number; proteinG: number; carbsG: number; fatG: number };
  source: Source;
  allergens: Allergen[];
}

const i = (id: string, name: string, [calories, proteinG, carbsG, fatG]: [number, number, number, number], source: Source = 'plant', allergens: Allergen[] = []): Ingredient =>
  ({ id, name, per100g: { calories, proteinG, carbsG, fatG }, source, allergens });

/**
 * What the recipes are made of. Values per 100 g from USDA FoodData Central reference figures,
 * rounded; raw weights for anything the recipe cooks, since that's what goes on the scale. A test
 * checks each against the 4/4/9 Atwater factors, as for the generic foods, so a typo fails CI.
 *
 * Allergens are the ingredient's own. Oats are marked gluten: they're usually processed alongside
 * wheat, and "gluten-free" oats are a separate product.
 */
export const INGREDIENTS: Ingredient[] = [
  // --- meat, fish, eggs ---------------------------------------------------------------------------
  i('chicken-breast', 'Chicken breast', [120, 22.5, 0, 2.6], 'poultry'),
  i('turkey-mince', 'Turkey mince (7% fat)', [150, 18.7, 0, 8.3], 'poultry'),
  i('beef-mince', 'Lean beef mince (5% fat)', [137, 21.4, 0, 5], 'meat'),
  i('salmon', 'Salmon fillet', [208, 20.4, 0, 13.4], 'fish', ['fish']),
  i('cod', 'Cod fillet', [82, 17.8, 0, 0.7], 'fish', ['fish']),
  i('tuna', 'Tuna, canned in water, drained', [116, 25.5, 0, 0.8], 'fish', ['fish']),
  i('shrimp', 'Raw prawns, peeled', [85, 20.1, 0, 0.5], 'shellfish', ['shellfish']),
  i('egg', 'Eggs', [143, 12.6, 0.7, 9.5], 'egg', ['eggs']),

  // --- dairy ------------------------------------------------------------------------------------------
  i('greek-yogurt', 'Greek yogurt, 0% fat', [59, 10.2, 3.6, 0.4], 'dairy', ['dairy']),
  i('cottage-cheese', 'Cottage cheese, low fat', [84, 11, 4.3, 2.3], 'dairy', ['dairy']),
  i('milk', 'Semi-skimmed milk', [50, 3.3, 4.8, 2], 'dairy', ['dairy']),
  i('feta', 'Feta', [264, 14.2, 4.1, 21.3], 'dairy', ['dairy']),
  i('parmesan', 'Parmesan', [392, 35.8, 3.2, 25.8], 'dairy', ['dairy']),
  i('cheddar', 'Cheddar', [403, 24.9, 1.3, 33.1], 'dairy', ['dairy']),
  i('whey', 'Whey protein powder', [380, 78, 8, 5], 'dairy', ['dairy']),

  // --- plant protein ---------------------------------------------------------------------------------
  i('tofu', 'Firm tofu', [144, 15.8, 3.5, 8.7], 'plant', ['soy']),
  i('chickpeas', 'Chickpeas, canned, drained', [139, 7, 22.5, 2.8]),
  i('black-beans', 'Black beans, canned, drained', [91, 6, 16.6, 0.3]),
  i('red-lentils', 'Red lentils, dry', [358, 24.6, 63.1, 2.2]),

  // --- grains and starches ----------------------------------------------------------------------------
  i('oats', 'Rolled oats', [379, 13.2, 67.7, 6.5], 'plant', ['gluten']),
  i('rice', 'Rice, dry', [365, 7.1, 80, 0.7]),
  i('quinoa', 'Quinoa, dry', [368, 14.1, 64.2, 6.1]),
  i('pasta', 'Pasta, dry', [371, 13, 74.7, 1.5], 'plant', ['gluten']),
  i('wrap', 'Flour tortilla wrap', [310, 8.3, 51.6, 7.9], 'plant', ['gluten']),
  i('bread', 'Wholegrain bread', [252, 12.4, 42.7, 3.5], 'plant', ['gluten']),
  i('potato', 'Potatoes', [77, 2, 17.5, 0.1]),
  i('sweet-potato', 'Sweet potato', [86, 1.6, 20.1, 0.1]),

  // --- fruit and vegetables ----------------------------------------------------------------------------
  i('banana', 'Banana', [89, 1.1, 22.8, 0.3]),
  i('blueberries', 'Blueberries', [57, 0.7, 14.5, 0.3]),
  i('avocado', 'Avocado', [160, 2, 8.5, 14.7]),
  i('lemon-juice', 'Lemon juice', [22, 0.4, 6.9, 0.2]),
  i('spinach', 'Spinach', [23, 2.9, 3.6, 0.4]),
  i('broccoli', 'Broccoli', [34, 2.8, 6.6, 0.4]),
  i('bell-pepper', 'Bell pepper', [31, 1, 6, 0.3]),
  i('tomato', 'Tomatoes', [18, 0.9, 3.9, 0.2]),
  i('canned-tomatoes', 'Chopped tomatoes, canned', [32, 1.6, 7.3, 0.3]),
  i('cucumber', 'Cucumber', [15, 0.7, 3.6, 0.1]),
  i('onion', 'Onion', [40, 1.1, 9.3, 0.1]),
  i('garlic', 'Garlic', [149, 6.4, 33.1, 0.5]),
  i('lettuce', 'Lettuce', [17, 1.2, 3.3, 0.3]),
  i('carrot', 'Carrots', [41, 0.9, 9.6, 0.2]),
  i('mushrooms', 'Mushrooms', [22, 3.1, 3.3, 0.3]),
  i('courgette', 'Courgette', [17, 1.2, 3.1, 0.3]),
  i('peas', 'Frozen peas', [81, 5.4, 14.5, 0.4]),

  // --- fats, nuts, seeds, sauces ------------------------------------------------------------------------
  i('olive-oil', 'Olive oil', [884, 0, 0, 100]),
  i('peanut-butter', 'Peanut butter', [588, 25, 20, 50], 'plant', ['peanuts']),
  i('almonds', 'Almonds', [579, 21.2, 21.6, 49.9], 'plant', ['tree_nuts']),
  i('chia', 'Chia seeds', [486, 16.5, 42.1, 30.7]),
  i('tahini', 'Tahini', [595, 17, 21.2, 53.8], 'plant', ['sesame']),
  i('hummus', 'Hummus', [166, 7.9, 14.3, 9.6], 'plant', ['sesame']),
  i('soy-sauce', 'Soy sauce', [53, 8.1, 4.9, 0.6], 'plant', ['soy', 'gluten']),
  i('honey', 'Honey', [304, 0.3, 82.4, 0], 'honey'),
  i('maple-syrup', 'Maple syrup', [260, 0, 67, 0.1]),
];

export const INGREDIENT_BY_ID: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((x) => [x.id, x]));
