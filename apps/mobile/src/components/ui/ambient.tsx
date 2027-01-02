import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, currentTheme } from '@fittrack/shared';

/** A soft radial glow: a colour fading to nothing at its edge. */
export function Glow({ id, size, stops }: { id: string; size: number; stops: [string, number][] }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          {stops.map(([color, opacity], i) => (
            <Stop key={i} offset={`${(i / (stops.length - 1)) * 100}%`} stopColor={color} stopOpacity={opacity} />
          ))}
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
  }, []);
  return reduce;
}

/** One value looping 0 → 1 → 0, slowly. */
function useDrift(ms: number, reduce: boolean, delay = 0): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, ms, reduce, delay]);
  return v;
}

/**
 * The theme's living background, behind a screen's content: Ember's warm glow, breathing; Aurora's
 * three lights drifting slowly. Nothing for Classic, and nothing moves with Reduce Motion on.
 * Purely decorative: it takes no touches and says nothing to screen readers.
 */
export default function Ambient() {
  const theme = currentTheme();
  const { width } = useWindowDimensions();
  const reduce = useReduceMotion();
  const a = useDrift(4200, reduce || theme === 'classic');
  const b = useDrift(16000, reduce || theme !== 'aurora', 800);
  const c = useDrift(21000, reduce || theme !== 'aurora', 2400);
  if (theme === 'classic') return null;

  if (theme === 'ember') {
    const size = width * 1.5;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View
          style={{
            position: 'absolute',
            left: (width - size) / 2,
            top: -size * 0.35,
            opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] }),
            transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
          }}
        >
          <Glow id="ember-glow" size={size} stops={[[colors.gradientStart, 0.34], [colors.gradientEnd, 0.14], [colors.gradientEnd, 0]]} />
        </Animated.View>
      </View>
    );
  }

  const size = width * 1.3;
  const blob = (v: Animated.Value, color: string, x: number, y: number, dx: number, dy: number, id: string) => (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: [
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
        ],
      }}
    >
      <Glow id={id} size={size} stops={[[color, 0.42], [color, 0.12], [color, 0]]} />
    </Animated.View>
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {blob(a, colors.brandPrimary, -size * 0.45, -size * 0.35, width * 0.25, width * 0.18, 'aurora-1')}
      {blob(b, colors.brandSecondary, width - size * 0.45, size * 0.1, -width * 0.22, -width * 0.12, 'aurora-2')}
      {blob(c, colors.brandLime, -size * 0.3, size * 0.75, width * 0.2, -width * 0.15, 'aurora-3')}
    </View>
  );
}
