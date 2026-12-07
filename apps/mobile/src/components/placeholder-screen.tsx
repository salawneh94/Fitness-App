import type { LucideIcon } from 'lucide-react-native';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, tint } from '@fittrack/shared';

export default function PlaceholderScreen({ icon: Icon, title, note }: { icon: LucideIcon; title: string; note: string }) {
  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <View className="flex-1 items-center justify-center gap-3 px-8">
        <View className="w-16 h-16 rounded-2xl items-center justify-center" style={{ backgroundColor: tint(0.15) }}>
          <Icon color={colors.brandPrimary} size={28} />
        </View>
        <Text className="text-2xl font-bold text-white">{title}</Text>
        <Text className="text-sm text-center" style={{ color: '#8a95ab' }}>
          {note}
        </Text>
      </View>
    </SafeAreaView>
  );
}
