import type { MealType } from '../types';

export interface RecipeIngredient {
  /** An INGREDIENTS id — its nutrition and allergens are what the recipe's are worked out from. */
  id: string;
  /** Total for the whole recipe, all servings. */
  grams: number;
  /** How it's said in a kitchen, when grams alone would be odd: "3 eggs", "1 can". */
  amount?: string;
}

export interface Recipe {
  id: string;
  name: string;
  /** The meals it suits, best first. */
  meals: MealType[];
  /** Hands-on and cooking time together. */
  minutes: number;
  servings: number;
  ingredients: RecipeIngredient[];
  /** Seasoning and the like: to taste, too little to count. */
  extras?: string[];
  steps: string[];
  /** Keeps in the fridge for a few days — cook once, eat twice. */
  makeAhead?: boolean;
}

/**
 * The app's own recipes: quick, everyday, high in protein for what they are, and built from
 * ingredients any supermarket has. No pork or alcohol anywhere, so a halal diet only needs its
 * meat to be halal. Nutrition is never typed here — it's computed from the ingredients.
 *
 * These are a starting set, written to be checked by a nutritionist before launch.
 */
export const RECIPES: Recipe[] = [
  // ===== Breakfast ======================================================================================
  {
    id: 'protein-overnight-oats', name: 'Protein overnight oats', meals: ['breakfast', 'snack'], minutes: 5, servings: 1, makeAhead: true,
    ingredients: [{ id: 'oats', grams: 50 }, { id: 'greek-yogurt', grams: 150 }, { id: 'milk', grams: 100, amount: '100 ml' }, { id: 'blueberries', grams: 80 }, { id: 'chia', grams: 10, amount: '2 tsp' }, { id: 'honey', grams: 10, amount: '2 tsp' }],
    extras: ['A pinch of cinnamon'],
    steps: ['Stir the oats, yogurt, milk, chia and cinnamon together in a jar.', 'Cover and leave in the fridge overnight, or at least 4 hours.', 'Top with the blueberries and honey to serve.'],
  },
  {
    id: 'veggie-feta-omelette', name: 'Spinach, pepper & feta omelette', meals: ['breakfast', 'lunch'], minutes: 10, servings: 1,
    ingredients: [{ id: 'egg', grams: 150, amount: '3 eggs' }, { id: 'spinach', grams: 40, amount: 'a handful' }, { id: 'bell-pepper', grams: 50, amount: '½ pepper' }, { id: 'onion', grams: 30, amount: '¼ onion' }, { id: 'feta', grams: 30 }, { id: 'olive-oil', grams: 5, amount: '1 tsp' }],
    extras: ['Salt and black pepper'],
    steps: ['Finely chop the pepper and onion; beat the eggs with salt and pepper.', 'Soften the pepper and onion in the oil over a medium heat for 3 minutes, then wilt in the spinach.', 'Pour in the eggs, tilt the pan to spread them, and cook until almost set.', 'Crumble over the feta, fold in half and slide onto a plate.'],
  },
  {
    id: 'greek-yogurt-bowl', name: 'Greek yogurt, berry & almond bowl', meals: ['breakfast', 'snack'], minutes: 3, servings: 1,
    ingredients: [{ id: 'greek-yogurt', grams: 250 }, { id: 'blueberries', grams: 100 }, { id: 'almonds', grams: 15, amount: 'about 12 almonds' }, { id: 'honey', grams: 10, amount: '2 tsp' }],
    steps: ['Spoon the yogurt into a bowl.', 'Roughly chop the almonds and scatter over with the berries.', 'Drizzle with honey.'],
  },
  {
    id: 'pb-banana-toast', name: 'Peanut butter & banana toast', meals: ['breakfast', 'snack'], minutes: 5, servings: 1,
    ingredients: [{ id: 'bread', grams: 80, amount: '2 slices' }, { id: 'peanut-butter', grams: 30, amount: '2 tbsp' }, { id: 'banana', grams: 100, amount: '1 banana' }],
    extras: ['A pinch of cinnamon'],
    steps: ['Toast the bread.', 'Spread with the peanut butter.', 'Slice the banana over the top and dust with cinnamon.'],
  },
  {
    id: 'tofu-scramble', name: 'Tofu scramble on toast', meals: ['breakfast', 'lunch'], minutes: 12, servings: 1,
    ingredients: [{ id: 'tofu', grams: 200 }, { id: 'spinach', grams: 40, amount: 'a handful' }, { id: 'tomato', grams: 80, amount: '1 tomato' }, { id: 'onion', grams: 40, amount: '¼ onion' }, { id: 'olive-oil', grams: 5, amount: '1 tsp' }, { id: 'bread', grams: 40, amount: '1 slice' }],
    extras: ['½ tsp turmeric', '½ tsp smoked paprika', 'Salt and black pepper'],
    steps: ['Soften the chopped onion in the oil for 3 minutes.', 'Crumble in the tofu with the turmeric, paprika, salt and pepper, and fry for 5 minutes.', 'Add the chopped tomato and spinach and cook until the spinach wilts.', 'Serve on the toast.'],
  },
  {
    id: 'banana-protein-pancakes', name: 'Banana protein pancakes', meals: ['breakfast'], minutes: 15, servings: 1,
    ingredients: [{ id: 'banana', grams: 100, amount: '1 ripe banana' }, { id: 'egg', grams: 100, amount: '2 eggs' }, { id: 'oats', grams: 40 }, { id: 'whey', grams: 20, amount: '⅔ scoop' }, { id: 'olive-oil', grams: 3, amount: 'a little, for the pan' }, { id: 'blueberries', grams: 50 }],
    steps: ['Blend the banana, eggs, oats and protein powder until smooth.', 'Heat a non-stick pan with a little oil over a medium heat.', 'Cook small pancakes for about 2 minutes a side, until golden.', 'Serve with the blueberries.'],
  },
  {
    id: 'avocado-egg-toast', name: 'Avocado & egg toast', meals: ['breakfast', 'lunch'], minutes: 10, servings: 1,
    ingredients: [{ id: 'bread', grams: 80, amount: '2 slices' }, { id: 'avocado', grams: 70, amount: '½ avocado' }, { id: 'egg', grams: 100, amount: '2 eggs' }, { id: 'lemon-juice', grams: 5, amount: 'a squeeze' }],
    extras: ['Chilli flakes', 'Salt and black pepper'],
    steps: ['Boil or poach the eggs (6–7 minutes for a soft boil).', 'Toast the bread; mash the avocado with the lemon, salt and pepper.', 'Spread the avocado on the toast, top with the eggs and a pinch of chilli.'],
  },

  // ===== Lunch ================================================================================================
  {
    id: 'chicken-rice-broccoli', name: 'Garlic soy chicken, rice & broccoli', meals: ['lunch', 'dinner'], minutes: 30, servings: 4, makeAhead: true,
    ingredients: [{ id: 'chicken-breast', grams: 600, amount: '4 breasts' }, { id: 'rice', grams: 300 }, { id: 'broccoli', grams: 400, amount: '1 large head' }, { id: 'soy-sauce', grams: 40, amount: '3 tbsp' }, { id: 'olive-oil', grams: 20, amount: '1½ tbsp' }, { id: 'garlic', grams: 10, amount: '3 cloves' }],
    steps: ['Cook the rice as the packet says.', 'Cut the chicken into strips and brown in the oil over a high heat, 6–8 minutes, until cooked through.', 'Add the crushed garlic for a minute, then the soy sauce, and toss to coat.', 'Steam or boil the broccoli for 4 minutes.', 'Divide between 4 boxes — it keeps 3 days in the fridge.'],
  },
  {
    id: 'tuna-yogurt-wrap', name: 'Tuna & yogurt wrap', meals: ['lunch'], minutes: 5, servings: 1,
    ingredients: [{ id: 'tuna', grams: 140, amount: '1 can, drained' }, { id: 'greek-yogurt', grams: 40, amount: '2 tbsp' }, { id: 'wrap', grams: 64, amount: '1 large wrap' }, { id: 'lettuce', grams: 40, amount: 'a handful' }, { id: 'tomato', grams: 60, amount: '½ tomato' }, { id: 'lemon-juice', grams: 5, amount: 'a squeeze' }],
    extras: ['Black pepper'],
    steps: ['Mix the tuna with the yogurt, lemon and pepper.', 'Lay the lettuce and sliced tomato on the wrap, spoon the tuna along the middle.', 'Roll up tightly and cut in half.'],
  },
  {
    id: 'chickpea-feta-salad', name: 'Chickpea, cucumber & feta salad', meals: ['lunch'], minutes: 10, servings: 2, makeAhead: true,
    ingredients: [{ id: 'chickpeas', grams: 480, amount: '2 cans, drained' }, { id: 'cucumber', grams: 150, amount: '½ cucumber' }, { id: 'tomato', grams: 200, amount: '2 tomatoes' }, { id: 'onion', grams: 50, amount: '½ small red onion' }, { id: 'feta', grams: 80 }, { id: 'olive-oil', grams: 20, amount: '1½ tbsp' }, { id: 'lemon-juice', grams: 20, amount: '½ lemon' }],
    extras: ['Dried oregano', 'Salt and black pepper'],
    steps: ['Chop the cucumber, tomatoes and onion.', 'Toss with the chickpeas, oil, lemon, oregano, salt and pepper.', 'Crumble the feta over to serve.'],
  },
  {
    id: 'red-lentil-soup', name: 'Red lentil & tomato soup', meals: ['lunch', 'dinner'], minutes: 35, servings: 4, makeAhead: true,
    ingredients: [{ id: 'red-lentils', grams: 250 }, { id: 'onion', grams: 150, amount: '1 large onion' }, { id: 'carrot', grams: 200, amount: '2 carrots' }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'canned-tomatoes', grams: 400, amount: '1 can' }, { id: 'olive-oil', grams: 15, amount: '1 tbsp' }],
    extras: ['1 tsp ground cumin', '1 litre vegetable stock', 'Salt and black pepper'],
    steps: ['Soften the chopped onion and carrot in the oil for 8 minutes.', 'Add the garlic and cumin for a minute.', 'Add the lentils, tomatoes and stock; simmer 20 minutes, until the lentils collapse.', 'Blend until smooth and season.'],
  },
  {
    id: 'quinoa-buddha-bowl', name: 'Quinoa, chickpea & sweet potato bowl', meals: ['lunch', 'dinner'], minutes: 35, servings: 2, makeAhead: true,
    ingredients: [{ id: 'quinoa', grams: 150 }, { id: 'chickpeas', grams: 240, amount: '1 can, drained' }, { id: 'sweet-potato', grams: 300, amount: '1 large' }, { id: 'spinach', grams: 60, amount: '2 handfuls' }, { id: 'tahini', grams: 30, amount: '2 tbsp' }, { id: 'lemon-juice', grams: 20, amount: '½ lemon' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }],
    extras: ['Smoked paprika', 'Salt'],
    steps: ['Heat the oven to 200 °C. Toss the cubed sweet potato and chickpeas with the oil, paprika and salt; roast 25 minutes.', 'Meanwhile cook the quinoa as the packet says.', 'Whisk the tahini with the lemon and a splash of water into a pourable sauce.', 'Build bowls on the spinach and drizzle with the sauce.'],
  },
  {
    id: 'egg-fried-rice', name: 'Egg fried rice with peas', meals: ['lunch', 'dinner'], minutes: 15, servings: 2,
    ingredients: [{ id: 'rice', grams: 150 }, { id: 'egg', grams: 150, amount: '3 eggs' }, { id: 'peas', grams: 100 }, { id: 'carrot', grams: 80, amount: '1 carrot' }, { id: 'soy-sauce', grams: 20, amount: '1½ tbsp' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }],
    extras: ['Spring onions, if you have them'],
    steps: ['Cook the rice and let it cool — day-old rice fries best.', 'Fry the diced carrot and peas in the oil over a high heat for 3 minutes.', 'Push to one side, scramble the eggs in the space, then stir everything together with the rice.', 'Season with the soy sauce.'],
  },
  {
    id: 'hummus-veggie-wrap', name: 'Hummus & crunchy veg wrap', meals: ['lunch'], minutes: 5, servings: 1,
    ingredients: [{ id: 'wrap', grams: 64, amount: '1 large wrap' }, { id: 'hummus', grams: 60, amount: '3 tbsp' }, { id: 'carrot', grams: 50, amount: '½ carrot, grated' }, { id: 'cucumber', grams: 50 }, { id: 'lettuce', grams: 30 }, { id: 'bell-pepper', grams: 50, amount: '½ pepper' }],
    steps: ['Spread the hummus over the wrap.', 'Pile on the grated carrot and sliced cucumber, pepper and lettuce.', 'Roll up tightly and cut in half.'],
  },
  {
    id: 'chicken-caesar-light', name: 'Lighter chicken Caesar salad', meals: ['lunch', 'dinner'], minutes: 15, servings: 1,
    ingredients: [{ id: 'chicken-breast', grams: 150, amount: '1 breast' }, { id: 'lettuce', grams: 120, amount: '1 romaine heart' }, { id: 'parmesan', grams: 15 }, { id: 'greek-yogurt', grams: 40, amount: '2 tbsp' }, { id: 'lemon-juice', grams: 10, amount: '2 tsp' }, { id: 'bread', grams: 30, amount: '1 small slice' }],
    extras: ['½ garlic clove, crushed', 'Black pepper'],
    steps: ['Grill or pan-fry the chicken for 6–7 minutes a side; slice.', 'Toast the bread and cut into croutons.', 'Mix the yogurt, lemon, garlic, most of the parmesan and pepper into a dressing.', 'Toss the leaves with the dressing; top with chicken, croutons and the rest of the parmesan.'],
  },
  {
    id: 'black-bean-quesadilla', name: 'Black bean & cheese quesadillas', meals: ['lunch', 'dinner'], minutes: 15, servings: 2,
    ingredients: [{ id: 'wrap', grams: 128, amount: '2 wraps' }, { id: 'black-beans', grams: 240, amount: '1 can, drained' }, { id: 'cheddar', grams: 60 }, { id: 'bell-pepper', grams: 100, amount: '1 pepper' }, { id: 'onion', grams: 40, amount: '½ small onion' }],
    extras: ['1 tsp ground cumin', 'Salsa, to serve'],
    steps: ['Roughly mash the beans with the cumin.', 'Spread over half of each wrap; add the sliced pepper, onion and grated cheese.', 'Fold over and dry-fry 3 minutes a side, until crisp and melted.', 'Cut into wedges.'],
  },

  // ===== Dinner ===============================================================================================
  {
    id: 'salmon-sweet-potato', name: 'Lemon salmon, sweet potato & broccoli', meals: ['dinner'], minutes: 30, servings: 2,
    ingredients: [{ id: 'salmon', grams: 300, amount: '2 fillets' }, { id: 'sweet-potato', grams: 400, amount: '2 medium' }, { id: 'broccoli', grams: 300 }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }, { id: 'lemon-juice', grams: 10, amount: '½ lemon' }],
    extras: ['Salt and black pepper'],
    steps: ['Heat the oven to 200 °C. Roast the cubed sweet potato in the oil for 15 minutes.', 'Add the salmon and broccoli to the tray, season, and roast 12 more minutes.', 'Squeeze the lemon over the salmon to serve.'],
  },
  {
    id: 'turkey-chilli', name: 'Turkey & black bean chilli', meals: ['dinner', 'lunch'], minutes: 45, servings: 4, makeAhead: true,
    ingredients: [{ id: 'turkey-mince', grams: 500 }, { id: 'black-beans', grams: 480, amount: '2 cans, drained' }, { id: 'canned-tomatoes', grams: 800, amount: '2 cans' }, { id: 'onion', grams: 150, amount: '1 large onion' }, { id: 'bell-pepper', grams: 200, amount: '2 peppers' }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }, { id: 'rice', grams: 200 }],
    extras: ['2 tsp chilli powder', '2 tsp ground cumin', 'Salt'],
    steps: ['Soften the chopped onion and peppers in the oil for 5 minutes.', 'Add the mince and brown it, breaking it up.', 'Stir in the garlic and spices for a minute, then the tomatoes and beans; simmer 25 minutes.', 'Cook the rice and serve with the chilli. Keeps 3 days, or freezes.'],
  },
  {
    id: 'beef-bolognese', name: 'Lean beef bolognese', meals: ['dinner'], minutes: 40, servings: 4, makeAhead: true,
    ingredients: [{ id: 'beef-mince', grams: 500 }, { id: 'pasta', grams: 320 }, { id: 'canned-tomatoes', grams: 800, amount: '2 cans' }, { id: 'onion', grams: 150, amount: '1 large onion' }, { id: 'carrot', grams: 150, amount: '2 small carrots' }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }, { id: 'parmesan', grams: 20 }],
    extras: ['1 tsp dried oregano', 'Salt and black pepper'],
    steps: ['Soften the finely chopped onion and carrot in the oil for 8 minutes.', 'Add the mince and brown it; add the garlic and oregano for a minute.', 'Add the tomatoes and simmer 20 minutes; season.', 'Cook the pasta, toss with the sauce and finish with the parmesan.'],
  },
  {
    id: 'chicken-veg-stir-fry', name: 'Chicken & vegetable stir-fry', meals: ['dinner', 'lunch'], minutes: 25, servings: 2,
    ingredients: [{ id: 'chicken-breast', grams: 350, amount: '2 large breasts' }, { id: 'rice', grams: 150 }, { id: 'bell-pepper', grams: 200, amount: '2 peppers' }, { id: 'broccoli', grams: 200 }, { id: 'onion', grams: 100, amount: '1 onion' }, { id: 'soy-sauce', grams: 30, amount: '2 tbsp' }, { id: 'garlic', grams: 8, amount: '2 cloves' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }],
    extras: ['Fresh ginger, grated', 'Chilli flakes'],
    steps: ['Cook the rice.', 'Stir-fry the sliced chicken in the oil over a high heat for 5 minutes; take it out.', 'Stir-fry the vegetables for 4 minutes, adding the garlic and ginger for the last minute.', 'Return the chicken, add the soy sauce, toss, and serve over the rice.'],
  },
  {
    id: 'cod-potato-traybake', name: 'Cod, potato & courgette traybake', meals: ['dinner'], minutes: 40, servings: 2,
    ingredients: [{ id: 'cod', grams: 350, amount: '2 fillets' }, { id: 'potato', grams: 500 }, { id: 'tomato', grams: 200, amount: 'cherry tomatoes' }, { id: 'courgette', grams: 200, amount: '1 courgette' }, { id: 'olive-oil', grams: 15, amount: '1 tbsp' }, { id: 'lemon-juice', grams: 10, amount: '½ lemon' }],
    extras: ['Dried oregano', 'Salt and black pepper'],
    steps: ['Heat the oven to 200 °C. Roast the sliced potatoes in the oil for 20 minutes.', 'Add the sliced courgette, tomatoes and cod; season with oregano, salt and pepper.', 'Roast 12–15 minutes, until the fish flakes. Squeeze over the lemon.'],
  },
  {
    id: 'chickpea-spinach-curry', name: 'Chickpea & spinach curry', meals: ['dinner', 'lunch'], minutes: 30, servings: 4, makeAhead: true,
    ingredients: [{ id: 'chickpeas', grams: 480, amount: '2 cans, drained' }, { id: 'canned-tomatoes', grams: 400, amount: '1 can' }, { id: 'spinach', grams: 150, amount: '3 big handfuls' }, { id: 'onion', grams: 150, amount: '1 large onion' }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'olive-oil', grams: 15, amount: '1 tbsp' }, { id: 'rice', grams: 300 }],
    extras: ['2 tbsp curry powder', 'Fresh ginger, grated', 'Salt'],
    steps: ['Soften the chopped onion in the oil for 6 minutes.', 'Add the garlic, ginger and curry powder for a minute.', 'Add the tomatoes and chickpeas with a splash of water; simmer 15 minutes.', 'Stir in the spinach until it wilts. Serve with the rice.'],
  },
  {
    id: 'garlic-prawn-pasta', name: 'Garlic prawn & tomato pasta', meals: ['dinner'], minutes: 20, servings: 2,
    ingredients: [{ id: 'shrimp', grams: 300 }, { id: 'pasta', grams: 160 }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'olive-oil', grams: 15, amount: '1 tbsp' }, { id: 'tomato', grams: 200, amount: 'cherry tomatoes' }, { id: 'spinach', grams: 60, amount: '2 handfuls' }, { id: 'lemon-juice', grams: 10, amount: '½ lemon' }],
    extras: ['Chilli flakes', 'Salt'],
    steps: ['Cook the pasta; keep a cup of its water.', 'Fry the garlic and chilli in the oil for a minute, add the halved tomatoes for 3 minutes.', 'Add the prawns and cook 3 minutes, until pink.', 'Toss in the pasta, spinach, lemon and a splash of pasta water.'],
  },
  {
    id: 'chicken-fajitas', name: 'Chicken fajitas', meals: ['dinner'], minutes: 25, servings: 2,
    ingredients: [{ id: 'chicken-breast', grams: 350, amount: '2 large breasts' }, { id: 'wrap', grams: 256, amount: '4 wraps' }, { id: 'bell-pepper', grams: 200, amount: '2 peppers' }, { id: 'onion', grams: 100, amount: '1 onion' }, { id: 'greek-yogurt', grams: 80, amount: '4 tbsp' }, { id: 'olive-oil', grams: 10, amount: '2 tsp' }],
    extras: ['2 tsp fajita seasoning', 'Lime wedges'],
    steps: ['Slice the chicken, peppers and onion; toss with the oil and seasoning.', 'Cook in a hot pan for 8–10 minutes, until the chicken is cooked through.', 'Warm the wraps and fill with the chicken and a spoon of yogurt.'],
  },
  {
    id: 'lentil-mushroom-bolognese', name: 'Lentil & mushroom bolognese', meals: ['dinner'], minutes: 40, servings: 4, makeAhead: true,
    ingredients: [{ id: 'red-lentils', grams: 200 }, { id: 'pasta', grams: 320 }, { id: 'canned-tomatoes', grams: 800, amount: '2 cans' }, { id: 'onion', grams: 150, amount: '1 large onion' }, { id: 'carrot', grams: 150, amount: '2 small carrots' }, { id: 'mushrooms', grams: 200 }, { id: 'garlic', grams: 10, amount: '3 cloves' }, { id: 'olive-oil', grams: 15, amount: '1 tbsp' }],
    extras: ['1 tsp dried oregano', '500 ml vegetable stock', 'Salt and black pepper'],
    steps: ['Soften the chopped onion, carrot and mushrooms in the oil for 8 minutes.', 'Add the garlic and oregano for a minute.', 'Add the lentils, tomatoes and stock; simmer 20 minutes, until thick.', 'Cook the pasta and toss with the sauce.'],
  },
  {
    id: 'mushroom-spinach-frittata', name: 'Potato, mushroom & spinach frittata', meals: ['dinner', 'lunch', 'breakfast'], minutes: 30, servings: 2,
    ingredients: [{ id: 'egg', grams: 300, amount: '6 eggs' }, { id: 'mushrooms', grams: 150 }, { id: 'spinach', grams: 60, amount: '2 handfuls' }, { id: 'onion', grams: 60, amount: '½ onion' }, { id: 'feta', grams: 40 }, { id: 'olive-oil', grams: 5, amount: '1 tsp' }, { id: 'potato', grams: 200, amount: '2 small potatoes' }],
    extras: ['Salt and black pepper'],
    steps: ['Boil the sliced potatoes for 8 minutes; drain.', 'In an ovenproof pan, soften the onion and mushrooms in the oil; add the potatoes and spinach.', 'Pour over the beaten, seasoned eggs and crumble on the feta.', 'Cook gently 5 minutes, then finish under a hot grill until set.'],
  },

  // ===== Snacks ===============================================================================================
  {
    id: 'pb-banana-shake', name: 'Peanut butter banana protein shake', meals: ['snack', 'breakfast'], minutes: 3, servings: 1,
    ingredients: [{ id: 'milk', grams: 300, amount: '300 ml' }, { id: 'whey', grams: 30, amount: '1 scoop' }, { id: 'banana', grams: 100, amount: '1 banana' }, { id: 'peanut-butter', grams: 15, amount: '1 tbsp' }],
    extras: ['Ice'],
    steps: ['Blend everything with a few ice cubes until smooth.'],
  },
  {
    id: 'cottage-cheese-berries', name: 'Cottage cheese & berries', meals: ['snack'], minutes: 2, servings: 1,
    ingredients: [{ id: 'cottage-cheese', grams: 200 }, { id: 'blueberries', grams: 80 }, { id: 'honey', grams: 5, amount: '1 tsp' }],
    steps: ['Top the cottage cheese with the berries and a drizzle of honey.'],
  },
  {
    id: 'hummus-veg-sticks', name: 'Hummus & veg sticks', meals: ['snack'], minutes: 5, servings: 1,
    ingredients: [{ id: 'hummus', grams: 60, amount: '3 tbsp' }, { id: 'carrot', grams: 120, amount: '1 large carrot' }, { id: 'cucumber', grams: 100, amount: '⅓ cucumber' }],
    steps: ['Cut the carrot and cucumber into sticks and dip.'],
  },
  {
    id: 'eggs-and-tomatoes', name: 'Boiled eggs & cherry tomatoes', meals: ['snack'], minutes: 10, servings: 1,
    ingredients: [{ id: 'egg', grams: 100, amount: '2 eggs' }, { id: 'tomato', grams: 100, amount: 'a handful of cherry tomatoes' }],
    extras: ['Salt and black pepper'],
    steps: ['Boil the eggs for 8 minutes, cool in cold water and peel.', 'Season and eat with the tomatoes. Boil a batch — they keep 4 days in the fridge.'],
  },
  {
    id: 'almonds-banana', name: 'Banana & a handful of almonds', meals: ['snack'], minutes: 1, servings: 1,
    ingredients: [{ id: 'banana', grams: 100, amount: '1 banana' }, { id: 'almonds', grams: 25, amount: 'about 20 almonds' }],
    steps: ['That’s it — the simplest pre-workout snack there is.'],
  },
  {
    id: 'tuna-cucumber-bites', name: 'Tuna cucumber bites', meals: ['snack', 'lunch'], minutes: 5, servings: 1,
    ingredients: [{ id: 'tuna', grams: 70, amount: '½ can, drained' }, { id: 'greek-yogurt', grams: 20, amount: '1 tbsp' }, { id: 'cucumber', grams: 150, amount: '½ cucumber' }, { id: 'lemon-juice', grams: 5, amount: 'a squeeze' }],
    extras: ['Black pepper', 'Paprika'],
    steps: ['Mix the tuna with the yogurt, lemon and pepper.', 'Slice the cucumber into thick rounds and top each with a spoon of tuna and a pinch of paprika.'],
  },
  {
    id: 'maple-chia-oats-vegan', name: 'Maple, banana & chia porridge', meals: ['breakfast'], minutes: 8, servings: 1,
    ingredients: [{ id: 'oats', grams: 60 }, { id: 'chia', grams: 10, amount: '2 tsp' }, { id: 'banana', grams: 100, amount: '1 banana' }, { id: 'peanut-butter', grams: 15, amount: '1 tbsp' }, { id: 'maple-syrup', grams: 10, amount: '2 tsp' }],
    extras: ['250 ml water', 'A pinch of cinnamon'],
    steps: ['Simmer the oats and chia in the water for 5 minutes, stirring.', 'Top with the sliced banana, peanut butter, maple syrup and cinnamon.'],
  },
];
