import { Check } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { ThemeName } from '@fittrack/shared';
import { THEMES, THEME_LABELS, colors, tint } from '@fittrack/shared';
import { useAppearance } from '@/lib/appearance';
import PressableScale from './ui/pressable-scale';

const ORDER: ThemeName[] = ['classic', 'ember', 'aurora'];

/** Classic, Ember or Aurora: applies at once, to every screen, on this device. */
export default function AppearancePicker() {
  const theme = useAppearance((s) => s.theme);
  const setTheme = useAppearance((s) => s.setTheme);
  return (
    <View className="flex-row gap-2.5" accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {ORDER.map((name) => {
        const t = THEMES[name];
        const on = name === theme;
        return (
          <PressableScale
            key={name}
            hapticStyle="selection"
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${THEME_LABELS[name].label} theme`}
            onPress={() => setTheme(name)}
            className="flex-1 rounded-2xl p-3 gap-2 border-2"
            style={{ backgroundColor: t.background, borderColor: on ? colors.brandPrimary : colors.gridline }}
          >
            <View className="flex-row gap-1">
              {[t.gradientStart, t.gradientEnd, t.brandLime].map((c) => (
                <View key={c} className="w-4 h-4 rounded-full" style={{ backgroundColor: c }} />
              ))}
            </View>
            <View className="h-1.5 rounded-full" style={{ backgroundColor: t.surfaceSolid }}>
              <View className="h-1.5 rounded-full w-2/3" style={{ backgroundColor: t.brandPrimary }} />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-semibold" style={{ color: t.textPrimary }}>
                {THEME_LABELS[name].label}
              </Text>
              {on && (
                <View className="w-4 h-4 rounded-full items-center justify-center" style={{ backgroundColor: tint(1) }}>
                  <Check size={11} color={colors.background} />
                </View>
              )}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}
