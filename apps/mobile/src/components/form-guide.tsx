import { Text, View } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { colors, formCue, tint } from '@fittrack/shared';

/** How to do an exercise, in words: set up, the movement, the mistake to avoid. Works offline. */
export default function FormGuide({ exerciseId }: { exerciseId: string }) {
  const c = formCue(exerciseId);
  if (!c) return null;
  return (
    <View className="gap-3" accessibilityLabel="How to do it">
      {[
        { label: 'Set up', text: c.setup, color: colors.brandPrimary },
        { label: 'Do it', text: c.move, color: colors.brandPrimary },
        { label: 'Avoid', text: c.avoid, color: colors.statusWarning },
      ].map((p) => (
        <View key={p.label} className="gap-0.5">
          <Text className="text-xs font-bold uppercase tracking-wide" style={{ color: p.color }}>{p.label}</Text>
          <Text className="text-[15px]" style={{ color: colors.textPrimary, lineHeight: 22 }}>{p.text}</Text>
        </View>
      ))}
      {c.safety && (
        <View className="flex-row gap-2.5 p-3 rounded-xl" style={{ backgroundColor: tint(0.12, colors.statusWarning) }} accessibilityLabel="Safety note">
          <TriangleAlert size={16} color={colors.statusWarning} style={{ marginTop: 2 }} />
          <Text className="flex-1 text-sm" style={{ color: colors.textPrimary, lineHeight: 20 }}>{c.safety}</Text>
        </View>
      )}
    </View>
  );
}
