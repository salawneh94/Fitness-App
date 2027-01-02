import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@fittrack/shared';
import { haptic } from '@/lib/haptics';
import { Glow } from './ui/ambient';
import { LogoMark } from './ui/logo';

/** The loading screen's own logo is this wide (expo-splash-screen in app.json), so nothing jumps. */
const SIZE = 132;
const GLOW = 460;

// Milliseconds from the start. The handle pops up, drops, and clicks shut at CLICK.
const CLICK = 560;
const FADE = 1150;
const END = 1400;
/** Whatever happens to the animation, the app is uncovered by now. */
const GIVE_UP = 3000;

const HANDLE = require('../../assets/images/logo-handle.png');
const GAP = require('../../assets/images/logo-gap.png');
const UNLIT = require('../../assets/images/logo-unlit.png');
const LIT = require('../../assets/images/logo-lit.png');

/** The logo in the middle of the screen, waiting. */
export function OpeningStill({ children }: { children?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.background }}>
      <LogoMark size={SIZE} />
      <View style={{ position: 'absolute', top: '50%', marginTop: SIZE / 2 + 28 }}>{children}</View>
    </View>
  );
}

/**
 * The launch: the lock opens, snaps shut, and the keyhole lights. Plays over the app while it
 * loads; a tap skips it. With Reduce Motion on, the logo only fades away.
 *
 * `onStart` runs once the pictures are in, which is when the phone's loading screen can go.
 */
export default function OpeningAnimation({ onStart, onDone }: { onStart: () => void; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(false);
  const waitingFor = useRef(4);
  const started = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Called from timers set on the first render, so they go through a ref to stay current.
  const calls = useRef({ onStart, onDone });
  calls.current = { onStart, onDone };

  async function start() {
    if (started.current) return;
    started.current = true;
    const reduce = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    if (reduce) {
      setStill(true);
      t.setValue(FADE - 300);
    } else {
      timers.current.push(setTimeout(() => haptic('medium'), CLICK));
    }
    calls.current.onStart();
    const from = reduce ? FADE - 300 : 0;
    Animated.timing(t, { toValue: END, duration: END - from, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (finished) calls.current.onDone();
    });
  }

  useEffect(() => {
    const pending = timers.current;
    // Pictures that are slow or fail to load don't hold the app up.
    pending.push(setTimeout(() => void start(), 500));
    pending.push(
      setTimeout(() => {
        calls.current.onStart();
        calls.current.onDone();
      }, GIVE_UP)
    );
    return () => {
      pending.forEach(clearTimeout);
      t.stopAnimation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loaded = () => {
    waitingFor.current -= 1;
    if (waitingFor.current === 0) void start();
  };
  const at = (inputRange: number[], outputRange: number[]) => t.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

  // Up quickly with a small overshoot, a beat at the top, then down ever faster.
  const lift = at([100, 180, 260, 330, 420, 470, 520, CLICK], [0, -17, -23, -21, -21, -18, -9, 0]);
  const squash = at([CLICK, CLICK + 50, CLICK + 150, CLICK + 250], [1, 0.93, 1.03, 1]);
  const drop = at([CLICK, CLICK + 50, CLICK + 170], [0, 4, 0]);
  const light = at([100, 240, CLICK, CLICK + 90], [1, 0, 0, 1]);
  const glow = at([CLICK, CLICK + 130, CLICK + 450], [0, 1, 0.55]);
  const glowSize = at([CLICK, CLICK + 300], [0.5, 1]);
  const name = at([CLICK + 90, CLICK + 300], [0, 1]);
  const nameRise = at([CLICK + 90, CLICK + 300], [10, 0]);
  const layer = { position: 'absolute' as const, width: SIZE, height: SIZE };

  return (
    <Animated.View
      testID="opening"
      style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000, backgroundColor: colors.background, opacity: at([FADE, END], [1, 0]) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Pressable style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onPress={onDone}>
        <Animated.View style={{ width: SIZE, height: SIZE, transform: still ? [] : [{ translateY: drop }, { scale: squash }] }}>
          <Animated.View style={[layer, { transform: [{ translateY: still ? 0 : lift }] }]}>
            <Image source={HANDLE} style={layer} onLoad={loaded} fadeDuration={0} />
          </Animated.View>
          {/* The sliver of background between handle and body. */}
          <Image source={GAP} style={layer} tintColor={colors.background} onLoad={loaded} fadeDuration={0} />
          {!still && (
            <Animated.View
              pointerEvents="none"
              style={{ position: 'absolute', left: (SIZE - GLOW) / 2, top: (SIZE - GLOW) / 2 + 18, opacity: glow, transform: [{ scale: glowSize }] }}
            >
              <Glow id="opening-glow" size={GLOW} stops={[['#ff5a2e', 0.5], ['#ff3a4e', 0.16], ['#ff3a4e', 0]]} />
            </Animated.View>
          )}
          <Image source={UNLIT} style={layer} onLoad={loaded} fadeDuration={0} />
          <Animated.View style={[layer, { opacity: still ? 1 : light }]}>
            <Image source={LIT} style={layer} onLoad={loaded} fadeDuration={0} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: '50%', marginTop: SIZE / 2 + 16, opacity: still ? 1 : name, transform: still ? [] : [{ translateY: nameRise }] }}>
          <Text className="text-3xl font-bold" style={{ color: colors.textPrimary, letterSpacing: -0.8 }}>
            Locked <Text style={{ color: colors.brandPrimary }}>In</Text>
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
