import { useState } from 'react';
import { Text, View } from 'react-native';
import { ChevronRight, Sparkles } from 'lucide-react-native';
import { colors, tint } from '@fittrack/shared';
import CoachChat from './coach-chat';
import PressableScale from './ui/pressable-scale';

/** Overview: the way in to the coach. */
export default function CoachEntry() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale accessibilityRole="button" accessibilityLabel="Ask your coach" onPress={() => setOpen(true)}
        className="flex-row items-center gap-3 p-4 rounded-3xl border" style={{ backgroundColor: colors.surfaceSolid, borderColor: tint(0.35) }}>
        <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.18) }}>
          <Sparkles size={20} color={colors.brandPrimary} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-semibold" style={{ color: colors.textPrimary }}>Ask your coach</Text>
          <Text className="text-xs" style={{ color: colors.textSecondary }}>Knows your plan and how training's going — and can change your plan for you.</Text>
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </PressableScale>
      {open && <CoachChat onClose={() => setOpen(false)} />}
    </>
  );
}
