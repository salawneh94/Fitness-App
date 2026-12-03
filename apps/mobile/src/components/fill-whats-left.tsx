import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { FoodEntry, MealType } from '@fittrack/shared';
import { colors, fillWhatsLeft, mealForHour, todayISO } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_NAMES } from './usual-meal';
import PressableScale from './ui/pressable-scale';

/** From this hour on, what's left is worth filling; earlier, the day's meals are still to come. */
export const FILL_FROM_HOUR = 14;

/**
 * "540 kcal and 45 g protein left — your chicken wrap and a Greek yogurt would do it."
 *
 * Shown on today from the afternoon on, when there's a real gap and familiar foods that close it.
 * One tap logs them all to the meal that fits the hour; `onLogged` gets the new entries for undo.
 */
export default function FillWhatsLeftCard({
  left,
  onLogged,
}: {
  left: { calories: number; proteinG: number };
  onLogged: (entries: FoodEntry[], meal: MealType) => void;
}) {
  const foodEntries = useAppStore((s) => s.foodEntries);
  const logFoods = useAppStore((s) => s.logFoods);
  const [hidden, setHidden] = useState(false);
  const hour = new Date().getHours();
  const meal = mealForHour(hour);
  const today = todayISO();
  const kcal = Math.round(left.calories);
  const protein = Math.round(left.proteinG);
  const suggestion = useMemo(
    () => (hour >= FILL_FROM_HOUR ? fillWhatsLeft(foodEntries, { calories: kcal, proteinG: protein }, meal, today) : null),
    [foodEntries, kcal, protein, meal, today, hour],
  );
  if (!suggestion || hidden) return null;

  const gap = suggestion.left.proteinG > 0 ? `${suggestion.left.calories} kcal and ${suggestion.left.proteinG} g protein left` : `${suggestion.left.calories} kcal left`;

  return (
    <View
      className="p-4 rounded-2xl gap-3"
      style={{ backgroundColor: 'rgba(34,211,238,0.08)', borderWidth: 1, borderColor: 'rgba(34,211,238,0.25)' }}
      accessibilityLabel={`Fill what's left: ${gap}. ${suggestion.foods.map((f) => f.name).join(', ')} would add ${suggestion.calories} kcal and ${suggestion.proteinG} g protein.`}
    >
      <View className="flex-row items-center gap-2">
        <Sparkles size={16} color={colors.brandPrimary} />
        <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.brandPrimary }}>
          Fill what's left
        </Text>
      </View>
      <Text className="text-sm" style={{ color: colors.textSecondary }}>
        {gap}. From what you usually eat:
      </Text>
      <View className="gap-1.5">
        {suggestion.foods.map((f) => (
          <View key={`${f.name}|${f.brand ?? ''}`} className="flex-row items-center justify-between">
            <Text className="flex-1 text-sm font-medium" style={{ color: colors.textPrimary }} numberOfLines={1}>
              {f.quantity !== 1 ? `${f.quantity} × ` : ''}
              {f.name}
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
              {Math.round(f.calories * f.quantity)} kcal · {Math.round(f.proteinG * f.quantity)} g protein
            </Text>
          </View>
        ))}
      </View>
      <Text className="text-xs" style={{ color: colors.textMuted }}>
        Together: {suggestion.calories} kcal · {suggestion.proteinG} g protein
      </Text>
      <View className="flex-row gap-2">
        <PressableScale
          hapticStyle="success"
          accessibilityRole="button"
          accessibilityLabel={`Log these to ${MEAL_NAMES[meal]}`}
          onPress={() => onLogged(logFoods(suggestion.foods, meal, today), meal)}
          className="flex-1 py-2.5 rounded-full items-center"
          style={{ backgroundColor: colors.brandPrimaryDark }}
        >
          <Text className="text-white text-sm font-semibold">Log to {MEAL_NAMES[meal]}</Text>
        </PressableScale>
        <PressableScale
          hapticStyle="selection"
          accessibilityRole="button"
          accessibilityLabel="Not now"
          onPress={() => setHidden(true)}
          className="px-4 py-2.5 rounded-full items-center border"
          style={{ borderColor: colors.gridline }}
        >
          <Text className="text-sm" style={{ color: colors.textSecondary }}>
            Not now
          </Text>
        </PressableScale>
      </View>
    </View>
  );
}
