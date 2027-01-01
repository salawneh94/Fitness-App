import { Image, Text, View } from 'react-native';
import { colors } from '@fittrack/shared';

/** The kettlebell lock, drawn by scripts/build-icons.mjs. White goes on coloured backgrounds. */
export function LogoMark({ size, white = false }: { size: number; white?: boolean }) {
  return (
    <Image
      source={white ? require('../../../assets/images/logo-mark-white.png') : require('../../../assets/images/logo-mark.png')}
      style={{ width: size, height: size }}
      accessible={false}
      fadeDuration={0}
    />
  );
}

/** The mark with the name under it: loading and sign-in. */
export default function Logo({ size = 104 }: { size?: number }) {
  return (
    <View className="items-center gap-3">
      <LogoMark size={size} />
      <Text className="text-3xl font-bold" style={{ color: colors.textPrimary, letterSpacing: -0.8 }}>
        Locked <Text style={{ color: colors.brandPrimary }}>In</Text>
      </Text>
    </View>
  );
}

/** The signature on cards people share. */
export function LogoSignature({ color = 'white', white = true }: { color?: string; white?: boolean }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <LogoMark size={20} white={white} />
      <Text className="text-xs font-extrabold" style={{ color, letterSpacing: 2 }}>LOCKED IN</Text>
    </View>
  );
}
