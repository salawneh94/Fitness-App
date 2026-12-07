/** How someone eats. 'anything' is the default: no restriction. */
export type Diet = 'anything' | 'vegetarian' | 'vegan' | 'pescatarian' | 'halal';

export const DIETS: Diet[] = ['anything', 'vegetarian', 'vegan', 'pescatarian', 'halal'];

export const DIET_LABELS: Record<Diet, string> = {
  anything: 'No restrictions',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  halal: 'Halal',
};

export const DIET_NOTES: Record<Diet, string> = {
  anything: 'Everything is on the menu.',
  vegetarian: 'No meat or fish.',
  vegan: 'Nothing from animals.',
  pescatarian: 'Fish and seafood, no other meat.',
  halal: 'No pork or alcohol, and halal meat.',
};

/** The common food allergens — the major ones food labelling law lists in most countries. */
export type Allergen = 'peanuts' | 'tree_nuts' | 'dairy' | 'eggs' | 'gluten' | 'soy' | 'fish' | 'shellfish' | 'sesame';

export const ALLERGENS: Allergen[] = ['peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'fish', 'shellfish', 'sesame'];

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  peanuts: 'Peanuts',
  tree_nuts: 'Tree nuts',
  dairy: 'Dairy',
  eggs: 'Eggs',
  gluten: 'Gluten',
  soy: 'Soy',
  fish: 'Fish',
  shellfish: 'Shellfish',
  sesame: 'Sesame',
};

export function isDiet(v: unknown): v is Diet {
  return typeof v === 'string' && (DIETS as string[]).includes(v);
}

export function isAllergen(v: unknown): v is Allergen {
  return typeof v === 'string' && (ALLERGENS as string[]).includes(v);
}
