import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ambient from '@/components/ui/ambient';
import { useAppStore } from '@/store/useAppStore';
import { useAdaptiveTargets } from '@/hooks/use-adaptive-targets';
import AdaptiveTargetCard from '@/components/adaptive-target-card';
import type { FoodEntry, MealType, Micronutrients } from '@fittrack/shared';
import { addDaysISO, colors, parseISODate, todayISO } from '@fittrack/shared';
import Card from '@/components/ui/card';
import CalorieRing from '@/components/charts/calorie-ring';
import MacroBars from '@/components/charts/macro-bars';
import MicronutrientList from '@/components/micronutrient-list';
import AddFoodModal from '@/components/add-food-modal';
import SavedMealsSection from '@/components/saved-meals-section';
import UsualMealRow, { MEAL_NAMES } from '@/components/usual-meal';
import FillWhatsLeftCard from '@/components/fill-whats-left';
import RecipesSection from '@/components/recipes-section';
import EditFoodEntryModal from '@/components/edit-food-entry-modal';
import UndoToast from '@/components/ui/undo-toast';
import WaterCard from '@/components/water-card';
import PressableScale from '@/components/ui/pressable-scale';

const MEALS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
];

export default function NutritionScreen() {
  const profile = useAppStore((s) => s.profile)!; // gated by root layout
  const foodEntries = useAppStore((s) => s.foodEntries);
  const removeFoodEntry = useAppStore((s) => s.removeFoodEntry);
  const restoreFoodEntry = useAppStore((s) => s.restoreFoodEntry);
  const [addingMeal, setAddingMeal] = useState<MealType | null>(null);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  // What the toast would put back: a logged food or a saved meal, whichever was deleted last.
  const [undo, setUndo] = useState<{ id: string; message: string; restore: () => void } | null>(null);
  const restoreSavedMeal = useAppStore((s) => s.restoreSavedMeal);

  // The day on screen. Everything here — totals, meals, water, adding — follows it, so a forgotten
  // dinner can be filled in the next morning. Forgotten days aren't only a gap in the diary: the
  // adaptive target won't measure maintenance until most days are fully logged.
  const actualToday = todayISO();
  const [day, setDay] = useState(actualToday);
  const today = day;
  const isToday = day === actualToday;
  const dayLabel = isToday
    ? 'Today'
    : day === addDaysISO(actualToday, -1)
      ? 'Yesterday'
      : parseISODate(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const adaptiveTargets = useAdaptiveTargets(profile);
  const { targets } = adaptiveTargets;

  // One pass over today's entries produces the macro totals, the micronutrient totals, and the
  // per-meal grouping — previously this screen walked the full entry list five separate times
  // (once for totals, then again inside each of the four meal cards) on every render.
  const { consumed, microTotals, byMeal } = useMemo(() => {
    const consumedTotals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    const micros: Micronutrients = {};
    const grouped = new Map<MealType, FoodEntry[]>();

    for (const f of foodEntries) {
      if (f.date !== today) continue;

      consumedTotals.calories += f.calories * f.quantity;
      consumedTotals.proteinG += f.proteinG * f.quantity;
      consumedTotals.carbsG += f.carbsG * f.quantity;
      consumedTotals.fatG += f.fatG * f.quantity;

      if (f.micros) {
        for (const [k, v] of Object.entries(f.micros)) {
          if (typeof v !== 'number') continue;
          const key = k as keyof Micronutrients;
          micros[key] = (micros[key] ?? 0) + v * f.quantity;
        }
      }

      const bucket = grouped.get(f.meal);
      if (bucket) bucket.push(f);
      else grouped.set(f.meal, [f]);
    }

    return { consumed: consumedTotals, microTotals: micros, byMeal: grouped };
  }, [foodEntries, today]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }} edges={['top']}>
      <Ambient />
      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingVertical: 16, gap: 24 }}>
        <View>
          <Text className="text-2xl font-bold" style={{ color: colors.textPrimary }}>
            Nutrition
          </Text>
          <Text className="text-sm" style={{ color: colors.textSecondary }}>
            Search, scan or re-log a meal — and keep track of your water.
          </Text>
        </View>

        <View className="flex-row items-center justify-between rounded-2xl px-2 py-1" style={{ backgroundColor: colors.chartSurface }}>
          <PressableScale
            hapticStyle="selection"
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            onPress={() => setDay((d) => addDaysISO(d, -1))}
            className="p-2"
          >
            <ChevronLeft size={20} color={colors.textSecondary} />
          </PressableScale>
          <View className="items-center">
            <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }} accessibilityRole="header">
              {dayLabel}
            </Text>
            {!isToday && (
              <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={() => setDay(actualToday)}>
                <Text className="text-xs" style={{ color: colors.brandPrimary }}>
                  Back to today
                </Text>
              </PressableScale>
            )}
          </View>
          <PressableScale
            hapticStyle="selection"
            accessibilityRole="button"
            accessibilityLabel="Next day"
            disabled={isToday}
            onPress={() => setDay((d) => (d < actualToday ? addDaysISO(d, 1) : d))}
            className="p-2"
            style={{ opacity: isToday ? 0.3 : 1 }}
          >
            <ChevronRight size={20} color={colors.textSecondary} />
          </PressableScale>
        </View>

        <Card title="Calories">
          <CalorieRing consumed={consumed.calories} target={targets.calories} />
        </Card>

        {isToday && (
          <FillWhatsLeftCard
            left={{ calories: targets.calories - consumed.calories, proteinG: targets.proteinG - consumed.proteinG }}
            onLogged={(created, meal) =>
              setUndo({
                id: created[0].id,
                message: `Logged ${created.length} ${created.length === 1 ? 'food' : 'foods'} to ${MEAL_NAMES[meal]}`,
                restore: () => created.forEach((e) => removeFoodEntry(e.id)),
              })
            }
          />
        )}

        <AdaptiveTargetCard state={adaptiveTargets} unitSystem={profile.unitSystem} />

        <Card title="Macros">
          <MacroBars
            protein={{ consumed: consumed.proteinG, target: targets.proteinG }}
            carbs={{ consumed: consumed.carbsG, target: targets.carbsG }}
            fat={{ consumed: consumed.fatG, target: targets.fatG }}
          />
        </Card>

        <RecipesSection
          profile={profile}
          date={day}
          isToday={isToday}
          left={{ calories: targets.calories - consumed.calories, proteinG: targets.proteinG - consumed.proteinG }}
          targetKcal={targets.calories}
          onLogged={(created, meal, recipe) =>
            setUndo({
              id: created[0].id,
              message: `Logged ${recipe.name} to ${MEAL_NAMES[meal]}`,
              restore: () => created.forEach((e) => removeFoodEntry(e.id)),
            })
          }
        />

        <WaterCard profile={profile} date={day} />

        <Card title={isToday ? 'Micronutrients Today' : 'Micronutrients'}>
          <MicronutrientList totals={microTotals} />
        </Card>

        <SavedMealsSection
          date={day}
          onRemoved={(meal) => setUndo({ id: meal.id, message: `Deleted ${meal.name}`, restore: () => restoreSavedMeal(meal) })}
        />

        <View style={{ gap: 16 }}>
          {MEALS.map(({ key, label }) => {
            const entries = byMeal.get(key) ?? [];
            const mealCals = entries.reduce((s, e) => s + e.calories * e.quantity, 0);
            return (
              <Card
                key={key}
                title={label}
                action={
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    {Math.round(mealCals)} kcal
                  </Text>
                }
              >
                {entries.length === 0 ? (
                  <>
                    <UsualMealRow
                      meal={key}
                      date={day}
                      onLogged={(created) =>
                        setUndo({
                          id: created[0].id,
                          message: `Logged your usual ${label.toLowerCase()}`,
                          restore: () => created.forEach((e) => removeFoodEntry(e.id)),
                        })
                      }
                    />
                    <Text className="text-sm mb-3" style={{ color: colors.textMuted }}>
                      Nothing logged yet.
                    </Text>
                  </>
                ) : (
                  <View className="mb-3">
                    {entries.map((e) => (
                      <View
                        key={e.id}
                        className="flex-row items-center justify-between py-2 border-b"
                        style={{ borderColor: colors.gridline }}
                      >
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${e.name}`}
                          onPress={() => setEditing(e)}
                          className="flex-1 min-w-0"
                        >
                          <View className="flex-row items-center gap-1.5">
                            {e.source === 'barcode' && <ScanBarcode size={13} color={colors.textMuted} />}
                            {e.source === 'search' && <Search size={13} color={colors.textMuted} />}
                            <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                              {e.name}
                            </Text>
                          </View>
                          <Text className="text-xs" style={{ color: colors.textMuted }}>
                            {e.quantity} × {e.servingLabel ?? 'serving'} · {Math.round(e.calories * e.quantity)} kcal
                          </Text>
                        </PressableScale>
                        <PressableScale
                          accessibilityLabel={`Remove ${e.name}`}
                          accessibilityRole="button"
                          hapticStyle="warning"
                          onPress={() => {
                            removeFoodEntry(e.id);
                            setUndo({ id: e.id, message: `Removed ${e.name}`, restore: () => restoreFoodEntry(e) });
                          }}
                          className="p-1.5"
                        >
                          <Trash2 size={15} color={colors.textMuted} />
                        </PressableScale>
                      </View>
                    ))}
                  </View>
                )}
                <PressableScale onPress={() => setAddingMeal(key)} className="flex-row items-center gap-1.5">
                  <Plus size={16} color={colors.brandPrimary} />
                  <Text className="text-sm font-medium" style={{ color: colors.brandPrimary }}>
                    Add food
                  </Text>
                </PressableScale>
              </Card>
            );
          })}
        </View>
      </ScrollView>

      {addingMeal && <AddFoodModal meal={addingMeal} date={day} onClose={() => setAddingMeal(null)} />}
      {editing && <EditFoodEntryModal entry={editing} onClose={() => setEditing(null)} />}
      {undo && (
        <UndoToast
          key={undo.id}
          message={undo.message}
          onUndo={undo.restore}
          onDone={() => setUndo(null)}
        />
      )}
    </SafeAreaView>
  );
}
