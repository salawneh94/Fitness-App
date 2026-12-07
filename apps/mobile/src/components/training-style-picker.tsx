import { Check, Dumbbell, Home, PersonStanding } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { TrainingStyle } from '@fittrack/shared';
import { colors } from '@fittrack/shared';
import PressableScale from './ui/pressable-scale';

const OPTIONS: { id: TrainingStyle; label: string; note: string; Icon: typeof Dumbbell }[] = [
  { id: 'gym', label: 'At a gym', note: 'Barbells, dumbbells, cables and machines.', Icon: Dumbbell },
  { id: 'home', label: 'At home', note: 'Little or no equipment.', Icon: Home },
  { id: 'calisthenics', label: 'Calisthenics', note: 'Bodyweight on bars and rings: push-ups to muscle-ups, handstands, levers.', Icon: PersonStanding },
];

/** Gym, home or calisthenics — it decides which plans are recommended. */
export default function TrainingStylePicker({ value, onChange }: { value: TrainingStyle; onChange: (s: TrainingStyle) => void }) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel="Where you train">
      {OPTIONS.map(({ id, label, note, Icon }) => {
        const selected = id === value;
        return (
          <PressableScale
            key={id}
            hapticStyle="selection"
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={label}
            onPress={() => onChange(id)}
            className="flex-row items-center gap-3 px-4 py-3 rounded-2xl border-2"
            style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.1)' : 'transparent' }}
          >
            <Icon size={20} color={selected ? colors.brandPrimary : colors.textMuted} />
            <View className="flex-1">
              <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                {label}
              </Text>
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                {note}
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
  );
}
