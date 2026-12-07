import { Check } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { Allergen, Diet } from '@fittrack/shared';
import { ALLERGENS, ALLERGEN_LABELS, DIETS, DIET_LABELS, DIET_NOTES, colors } from '@fittrack/shared';
import PressableScale from './ui/pressable-scale';

/** How someone eats and what they can't: one choice of diet, any number of allergies. */
export default function DietPicker({
  diet,
  allergies,
  onDiet,
  onAllergies,
}: {
  diet: Diet;
  allergies: Allergen[];
  onDiet: (d: Diet) => void;
  onAllergies: (a: Allergen[]) => void;
}) {
  return (
    <View className="gap-5">
      <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel="Diet">
        {DIETS.map((d) => {
          const selected = d === diet;
          return (
            <PressableScale
              key={d}
              hapticStyle="selection"
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={DIET_LABELS[d]}
              onPress={() => onDiet(d)}
              className="flex-row items-center justify-between px-4 py-3 rounded-2xl border-2"
              style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.1)' : 'transparent' }}
            >
              <View className="flex-1">
                <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                  {DIET_LABELS[d]}
                </Text>
                <Text className="text-xs" style={{ color: colors.textMuted }}>
                  {DIET_NOTES[d]}
                </Text>
              </View>
              {selected && (
                <View className="w-5 h-5 rounded-full items-center justify-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
                  <Check size={13} color="#fff" />
                </View>
              )}
            </PressableScale>
          );
        })}
      </View>

      <View>
        <Text className="text-sm font-medium mb-1" style={{ color: colors.textSecondary }}>
          Any allergies or foods to avoid?
        </Text>
        <Text className="text-xs mb-2.5" style={{ color: colors.textMuted }}>
          Recipes with these are never suggested. Always check labels too.
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = allergies.includes(a);
            return (
              <PressableScale
                key={a}
                hapticStyle="selection"
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={`Allergic to ${ALLERGEN_LABELS[a].toLowerCase()}`}
                onPress={() => onAllergies(on ? allergies.filter((x) => x !== a) : [...allergies, a])}
                className="px-3.5 py-2 rounded-full border"
                style={{ borderColor: on ? colors.statusWarning : colors.gridline, backgroundColor: on ? 'rgba(251,191,36,0.12)' : 'transparent' }}
              >
                <Text className="text-xs font-medium" style={{ color: on ? colors.statusWarning : colors.textSecondary }}>
                  {ALLERGEN_LABELS[a]}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
    </View>
  );
}
