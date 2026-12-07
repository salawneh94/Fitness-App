import { useMemo, useState } from 'react';
import { BookmarkPlus, ChefHat, Clock, Minus, Plus, Refrigerator, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { FoodEntry, MealType, Profile, Recipe, RecipeSuggestion } from '@fittrack/shared';
import {
  INGREDIENT_BY_ID,
  RECIPES,
  addDaysISO,
  allergenLine,
  colors,
  mealBudget,
  mealForHour,
  needsHalalMeat,
  recipeAsFood,
  recipeNutrition,
  suggestRecipes,
} from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import Card from './ui/card';
import PressableScale from './ui/pressable-scale';

const MEALS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
];
const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<MealType, string>;

/**
 * "Recipes for you": a few recipes for the meal at hand that fit the diet, avoid the allergies,
 * suit what's left of the day and bring protein. Tap one for the full recipe, log a serving in one
 * tap, or save it to My meals.
 */
export default function RecipesSection({
  profile,
  date,
  isToday,
  left,
  targetKcal,
  onLogged,
}: {
  profile: Profile;
  date: string;
  isToday: boolean;
  left: { calories: number; proteinG: number };
  targetKcal: number;
  onLogged: (entries: FoodEntry[], meal: MealType, recipe: Recipe) => void;
}) {
  const foodEntries = useAppStore((s) => s.foodEntries);
  const [meal, setMeal] = useState<MealType>(isToday ? mealForHour(new Date().getHours()) : 'dinner');
  const [open, setOpen] = useState<RecipeSuggestion | null>(null);

  const suggestions = useMemo(() => {
    const weekAgo = addDaysISO(date, -7);
    return suggestRecipes(RECIPES, {
      meal,
      // On a past day there's no "left" worth planning around, so the meal's usual share.
      budgetKcal: isToday ? mealBudget(meal, targetKcal, left.calories) : mealBudget(meal, targetKcal, targetKcal),
      proteinLeft: isToday ? Math.max(0, left.proteinG) : 0,
      goal: profile.goal,
      diet: profile.diet,
      allergies: profile.allergies,
      recent: foodEntries.filter((f) => f.date >= weekAgo && f.date <= date),
    }, 4);
  }, [meal, isToday, targetKcal, left.calories, left.proteinG, profile.goal, profile.diet, profile.allergies, foodEntries, date]);

  return (
    <Card title="Recipes for you">
      <View className="flex-row gap-2 mb-3" accessibilityRole="radiogroup" accessibilityLabel="Recipes for">
        {MEALS.map((m) => {
          const selected = m.key === meal;
          return (
            <PressableScale
              key={m.key}
              hapticStyle="selection"
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={`Recipes for ${m.label.toLowerCase()}`}
              onPress={() => setMeal(m.key)}
              className="px-3 py-1.5 rounded-full border"
              style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.12)' : 'transparent' }}
            >
              <Text className="text-xs font-medium" style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                {m.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {suggestions.length === 0 ? (
        <Text className="text-sm" style={{ color: colors.textMuted }}>
          No recipes fit your diet and allergies for this meal yet — more are on the way.
        </Text>
      ) : (
        <View className="gap-2">
          {suggestions.map((s) => (
            <PressableScale
              key={s.recipe.id}
              hapticStyle="selection"
              accessibilityRole="button"
              accessibilityLabel={`Recipe: ${s.recipe.name}`}
              onPress={() => setOpen(s)}
              className="flex-row items-center gap-3 p-3 rounded-2xl"
              style={{ backgroundColor: colors.background }}
            >
              <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: 'rgba(34,211,238,0.12)' }}>
                <ChefHat size={18} color={colors.brandPrimary} />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-medium" style={{ color: colors.textPrimary }} numberOfLines={1}>
                  {s.recipe.name}
                </Text>
                <Text className="text-xs" style={{ color: colors.textMuted }}>
                  {s.recipe.minutes} min · {s.nutrition.calories} kcal · {Math.round(s.nutrition.proteinG)} g protein
                </Text>
                {/* Time and protein are on the line above; the budget fit is the reason worth adding. */}
                {s.reasons
                  .filter((r) => r.startsWith('Fits'))
                  .map((r) => (
                    <Text key={r} className="text-[11px] mt-0.5" style={{ color: colors.brandPrimary }} numberOfLines={1}>
                      {r}
                      {s.recipe.makeAhead ? ' · keeps for later' : ''}
                    </Text>
                  ))}
              </View>
            </PressableScale>
          ))}
        </View>
      )}

      {open && (
        <RecipeSheet
          recipe={open.recipe}
          meal={meal}
          halal={profile.diet === 'halal'}
          onClose={() => setOpen(null)}
          onLog={(servings) => {
            const created = useAppStore.getState().logFoods([recipeAsFood(open.recipe, servings)], meal, date);
            onLogged(created, meal, open.recipe);
            setOpen(null);
          }}
        />
      )}
    </Card>
  );
}

/** The whole recipe: what it brings, what's in it, how to make it — and log or save it. */
function RecipeSheet({ recipe, meal, halal, onClose, onLog }: { recipe: Recipe; meal: MealType; halal: boolean; onClose: () => void; onLog: (servings: number) => void }) {
  const n = recipeNutrition(recipe);
  const [servings, setServings] = useState(1);
  const [saved, setSaved] = useState(false);
  const addSavedMeal = useAppStore((s) => s.addSavedMeal);
  const contains = allergenLine(recipe);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-start justify-between px-5 pt-5 pb-3 gap-3">
          <View className="flex-1">
            <Text className="text-xl font-bold" style={{ color: colors.textPrimary }} accessibilityRole="header">
              {recipe.name}
            </Text>
            <View className="flex-row items-center gap-3 mt-1">
              <View className="flex-row items-center gap-1">
                <Clock size={12} color={colors.textMuted} />
                <Text className="text-xs" style={{ color: colors.textMuted }}>
                  {recipe.minutes} min
                </Text>
              </View>
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                Makes {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}
              </Text>
              {recipe.makeAhead && (
                <View className="flex-row items-center gap-1">
                  <Refrigerator size={12} color={colors.textMuted} />
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    Keeps
                  </Text>
                </View>
              )}
            </View>
          </View>
          <PressableScale accessibilityLabel="Close recipe" accessibilityRole="button" onPress={onClose} className="p-1">
            <X size={20} color={colors.textPrimary} />
          </PressableScale>
        </View>

        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingBottom: 160, gap: 18 }}>
          <View className="flex-row gap-2" accessibilityLabel={`Per serving: ${n.calories} kcal, ${n.proteinG} g protein, ${n.carbsG} g carbs, ${n.fatG} g fat`}>
            {[
              { v: `${n.calories}`, l: 'kcal' },
              { v: `${Math.round(n.proteinG)}g`, l: 'protein' },
              { v: `${Math.round(n.carbsG)}g`, l: 'carbs' },
              { v: `${Math.round(n.fatG)}g`, l: 'fat' },
            ].map((x) => (
              <View key={x.l} className="flex-1 items-center py-2.5 rounded-2xl" style={{ backgroundColor: colors.chartSurface }}>
                <Text className="text-base font-bold" style={{ color: colors.textPrimary }}>
                  {x.v}
                </Text>
                <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                  {x.l}
                </Text>
              </View>
            ))}
          </View>
          <Text className="text-[11px] -mt-3" style={{ color: colors.textMuted }}>
            Per serving
          </Text>

          {(contains || (halal && needsHalalMeat(recipe))) && (
            <View className="p-3 rounded-2xl gap-1" style={{ backgroundColor: 'rgba(251,191,36,0.10)' }}>
              {contains && (
                <Text className="text-xs" style={{ color: colors.statusWarning }}>
                  {contains}. Check your labels.
                </Text>
              )}
              {halal && needsHalalMeat(recipe) && (
                <Text className="text-xs" style={{ color: colors.statusWarning }}>
                  Use halal-certified meat.
                </Text>
              )}
            </View>
          )}

          <View>
            <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
              Ingredients{recipe.servings > 1 ? ` · for ${recipe.servings}` : ''}
            </Text>
            {recipe.ingredients.map((ing) => (
              <View key={ing.id} className="flex-row justify-between py-1.5 border-b" style={{ borderColor: colors.gridline }}>
                <Text className="text-sm flex-1" style={{ color: colors.textPrimary }}>
                  {INGREDIENT_BY_ID[ing.id].name}
                </Text>
                <Text className="text-sm" style={{ color: colors.textSecondary }}>
                  {ing.amount ? `${ing.amount}${/\d+\s?(ml|g)\b/.test(ing.amount) ? '' : ` · ${ing.grams} g`}` : `${ing.grams} g`}
                </Text>
              </View>
            ))}
            {recipe.extras?.map((x) => (
              <Text key={x} className="text-sm py-1.5" style={{ color: colors.textSecondary }}>
                {x}
              </Text>
            ))}
          </View>

          <View>
            <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
              Method
            </Text>
            <View className="gap-3">
              {recipe.steps.map((step, i) => (
                <View key={i} className="flex-row gap-3">
                  <View className="w-6 h-6 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(34,211,238,0.14)' }}>
                    <Text className="text-xs font-bold" style={{ color: colors.brandPrimary }}>
                      {i + 1}
                    </Text>
                  </View>
                  <Text className="flex-1 text-sm leading-5" style={{ color: colors.textPrimary }}>
                    {step}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        <View className="absolute left-0 right-0 bottom-0 px-5 pt-3 pb-8 gap-2.5 border-t" style={{ backgroundColor: colors.background, borderColor: colors.gridline }}>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm" style={{ color: colors.textSecondary }}>
              Servings you're eating
            </Text>
            <View className="flex-row items-center gap-3">
              <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Fewer servings" disabled={servings <= 0.5}
                onPress={() => setServings((s) => Math.max(0.5, s - 0.5))} className="w-8 h-8 rounded-full border items-center justify-center" style={{ borderColor: colors.gridline, opacity: servings <= 0.5 ? 0.4 : 1 }}>
                <Minus size={14} color={colors.textPrimary} />
              </PressableScale>
              <Text className="text-base font-semibold w-8 text-center" style={{ color: colors.textPrimary }} accessibilityLabel={`${servings} servings`}>
                {servings}
              </Text>
              <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="More servings"
                onPress={() => setServings((s) => Math.min(4, s + 0.5))} className="w-8 h-8 rounded-full border items-center justify-center" style={{ borderColor: colors.gridline }}>
                <Plus size={14} color={colors.textPrimary} />
              </PressableScale>
            </View>
          </View>
          <View className="flex-row gap-2">
            <PressableScale
              hapticStyle="success"
              accessibilityRole="button"
              onPress={() => onLog(servings)}
              className="flex-1 py-3 rounded-full items-center"
              style={{ backgroundColor: colors.brandPrimaryDark }}
            >
              <Text className="text-white text-sm font-semibold">
                Log to {MEAL_LABEL[meal].toLowerCase()} · {Math.round(n.calories * servings)} kcal
              </Text>
            </PressableScale>
            <PressableScale
              hapticStyle="success"
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Saved to My meals' : 'Save to My meals'}
              disabled={saved}
              onPress={() => {
                const { source: _s, ...item } = recipeAsFood(recipe, 1);
                addSavedMeal(recipe.name, [item]);
                setSaved(true);
              }}
              className="px-4 py-3 rounded-full border flex-row items-center gap-1.5"
              style={{ borderColor: colors.gridline, opacity: saved ? 0.6 : 1 }}
            >
              <BookmarkPlus size={15} color={colors.textPrimary} />
              <Text className="text-sm" style={{ color: colors.textPrimary }}>
                {saved ? 'Saved' : 'Save'}
              </Text>
            </PressableScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}
