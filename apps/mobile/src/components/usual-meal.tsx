import { useMemo } from 'react';
import { Repeat } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { FoodEntry, MealType } from '@fittrack/shared';
import { colors, usualMeal } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import PressableScale from './ui/pressable-scale';

export const MEAL_NAMES: Record<MealType, string> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snack' };

/** The usual meal for `meal` on `date`, unless that meal already has something logged that day. */
export function useUsualMeal(meal: MealType, date: string) {
  const foodEntries = useAppStore((s) => s.foodEntries);
  return useMemo(() => {
    if (foodEntries.some((e) => e.date === date && e.meal === meal)) return null;
    return usualMeal(foodEntries, meal, date);
  }, [foodEntries, meal, date]);
}

/**
 * "Your usual breakfast — oats, flat white · 420 kcal · Log it."
 *
 * The fastest log there is: no sheet, no search, one tap for the meal someone has most mornings.
 * It shows only while that meal is still empty for the day, and says how often it's been eaten so
 * the suggestion explains itself. `onLogged` receives the new entries so the caller can offer undo.
 */
export default function UsualMealRow({
  meal,
  date,
  onLogged,
  compact = false,
}: {
  meal: MealType;
  date: string;
  onLogged: (entries: FoodEntry[], label: string) => void;
  compact?: boolean;
}) {
  const usual = useUsualMeal(meal, date);
  const logFoods = useAppStore((s) => s.logFoods);
  if (!usual) return null;
  const names = usual.foods.map((f) => f.name).join(', ');
  const label = `Your usual ${MEAL_NAMES[meal]}`;

  return (
    <View
      className="flex-row items-center gap-3 p-3 rounded-2xl"
      style={{ backgroundColor: 'rgba(34,211,238,0.08)', marginBottom: compact ? 0 : 12 }}
      accessibilityLabel={`${label}: ${names}, ${usual.calories} kcal. Eaten on ${usual.days} of your last ${usual.ofDays} ${MEAL_NAMES[meal]}s.`}
    >
      <Repeat size={18} color={colors.brandPrimary} />
      <View className="flex-1 min-w-0">
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          {label} · {usual.days} of your last {usual.ofDays}
        </Text>
        <Text className="text-sm font-medium" style={{ color: colors.textPrimary }} numberOfLines={2}>
          {names}
        </Text>
        <Text className="text-xs" style={{ color: colors.textSecondary }}>
          {usual.calories} kcal
        </Text>
      </View>
      <PressableScale
        hapticStyle="success"
        accessibilityRole="button"
        accessibilityLabel={`Log your usual ${MEAL_NAMES[meal]}`}
        onPress={() => onLogged(logFoods(usual.foods, meal, date), label)}
        className="px-4 py-2 rounded-full"
        style={{ backgroundColor: colors.brandPrimaryDark }}
      >
        <Text className="text-white text-sm font-semibold">Log it</Text>
      </PressableScale>
    </View>
  );
}
