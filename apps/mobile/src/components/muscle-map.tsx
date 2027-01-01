import { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import type { Exercise, Muscle } from '@fittrack/shared';
import { MUSCLE_LABELS, colors, muscleShare, tint } from '@fittrack/shared';
import PressableScale from './ui/pressable-scale';

type Side = 'front' | 'back';

// The left half of a figure, in a 200 × 400 box (x ≥ 100); the right half is its mirror image.
// Stylised rather than anatomical: each muscle group is one clear shape, so a glance reads which
// areas lit up.
const NEUTRAL: Record<Side, string[]> = {
  front: [
    'M100 8 C114 8 121 20 121 33 C121 47 112 56 100 56 Z',
    'M100 56 L110 56 L112 68 L100 70 Z',
    'M100 186 L124 188 Q132 202 128 214 L104 216 L100 214 Z',
    'M114 300 L134 296 Q138 304 134 310 L114 312 Z',
    'M118 386 L128 386 Q140 392 136 398 L116 398 Z',
    'M150 236 Q162 240 160 254 Q154 262 146 256 Q142 246 146 236 Z',
  ],
  back: [
    'M100 8 C114 8 121 20 121 33 C121 47 112 56 100 56 Z',
    'M100 56 L110 56 L112 64 L100 66 Z',
    'M114 300 L134 296 Q138 304 134 310 L114 312 Z',
    'M118 386 L128 386 Q140 392 136 398 L116 398 Z',
    'M150 236 Q162 240 160 254 Q154 262 146 256 Q142 246 146 236 Z',
  ],
};

const MUSCLE_PATHS: Record<Side, Partial<Record<Muscle, string>>> = {
  front: {
    shoulders: 'M126 70 Q148 66 157 86 Q161 102 152 112 Q142 100 130 94 Q124 82 126 70 Z',
    chest: 'M102 76 L126 72 Q130 92 142 104 Q138 116 124 120 Q110 122 102 116 Z',
    biceps: 'M146 114 Q158 118 159 140 Q158 158 150 166 Q141 152 140 132 Q140 120 146 114 Z',
    forearms: 'M149 170 Q161 176 163 200 Q162 222 156 234 L146 234 Q140 210 142 190 Q143 176 149 170 Z',
    abs: 'M102 122 L120 122 Q123 152 121 184 L102 186 Z',
    obliques: 'M123 120 Q138 116 140 140 Q140 168 126 186 Q125 152 123 120 Z',
    quads: 'M104 218 L130 216 Q144 248 139 286 Q132 298 116 298 Q106 266 104 218 Z',
    calves: 'M115 314 Q133 310 135 338 Q133 366 127 384 L118 384 Q111 350 115 314 Z',
  },
  back: {
    upper_back: 'M100 60 L112 60 Q128 68 142 76 L130 98 L112 112 L100 116 Z',
    shoulders: 'M142 76 Q158 80 159 98 Q156 110 148 114 Q140 100 133 92 Z',
    lats: 'M102 118 L114 112 L132 100 L144 102 Q148 130 134 158 Q120 168 104 166 Z',
    triceps: 'M147 116 Q160 120 159 144 Q156 162 148 168 Q140 148 140 128 Z',
    forearms: 'M149 170 Q161 176 163 200 Q162 222 156 234 L146 234 Q140 210 142 190 Q143 176 149 170 Z',
    lower_back: 'M102 168 L124 166 Q128 180 127 196 L102 198 Z',
    glutes: 'M102 200 L128 198 Q143 214 139 236 Q124 250 104 242 Z',
    hamstrings: 'M104 246 L137 240 Q142 270 135 296 L115 298 Q106 274 104 246 Z',
    calves: 'M115 314 Q135 310 137 338 Q133 366 126 384 L117 384 Q110 348 115 314 Z',
  },
};

/** Arms are drawn apart from the torso; everything else is fused into one silhouette underneath. */
const LIMBS = new Set<Muscle>(['biceps', 'triceps', 'forearms']);

type Paint = Partial<Record<Muscle, string>>;

function Half({ side, intensity, background, layer, paint }: { side: Side; intensity: Partial<Record<Muscle, number>>; background: string; layer: 'base' | 'lit'; paint?: Paint }) {
  const muscles = Object.entries(MUSCLE_PATHS[side]) as [Muscle, string][];
  if (layer === 'lit') {
    return (
      <>
        {muscles.filter(([m]) => intensity[m]).map(([m, d]) => (
          <Path key={m} d={d} fill={paint?.[m] ?? colors.brandPrimary} fillOpacity={intensity[m]} stroke={background} strokeWidth={1.6} strokeLinejoin="round" />
        ))}
      </>
    );
  }
  return (
    <>
      {NEUTRAL[side].map((d, i) => (
        <Path key={`n${i}`} d={d} fill={colors.bodyBase} stroke={colors.bodyBase} strokeWidth={7} strokeLinejoin="round" />
      ))}
      {muscles.map(([m, d]) => (
        <Path key={`u${m}`} d={d} fill={colors.bodyBase} stroke={colors.bodyBase} strokeWidth={LIMBS.has(m) ? 0 : 7} strokeLinejoin="round" />
      ))}
      {muscles.map(([m, d]) => (
        <Path key={m} d={d} fill={colors.bodyIdle} stroke={background} strokeWidth={1.6} strokeLinejoin="round" />
      ))}
      {side === 'front' && <Path d="M102 142 L121 141 M102 162 L122 162" stroke={background} strokeWidth={1.6} />}
    </>
  );
}

function Figure({ side, intensity, background, height, fade, paint }: { paint?: Paint; side: Side; intensity: Partial<Record<Muscle, number>>; background: string; height: number; fade: Animated.Value }) {
  const width = height / 2;
  const both = (layer: 'base' | 'lit') => (
    <Svg width={width} height={height} viewBox="0 0 200 400">
      <G>
        <Half side={side} intensity={intensity} background={background} layer={layer} paint={paint} />
      </G>
      <G transform="translate(200,0) scale(-1,1)">
        <Half side={side} intensity={intensity} background={background} layer={layer} paint={paint} />
      </G>
    </Svg>
  );
  return (
    <View style={{ width, height }} accessible={false}>
      {both('base')}
      {/* The lit muscles sit on their own layer so they can fade in over the figure as one. */}
      <Animated.View style={{ position: 'absolute', inset: 0, opacity: fade }}>{both('lit')}</Animated.View>
      <Text className="text-[10px] text-center" style={{ color: colors.textMuted, marginTop: -4 }}>
        {side === 'front' ? 'Front' : 'Back'}
      </Text>
    </View>
  );
}

/** Front and back, lit from muscle shares directly — for a month's or a week's totals. */
export function BodyFigures({ shares, background, height = 200, paint }: { /** A colour per muscle, instead of the brand's. */ paint?: Paint; shares: { muscle: Muscle; percent: number }[]; background: string; height?: number }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 900, delay: 250, useNativeDriver: true }).start();
  }, [fade]);
  const top = Math.max(1, ...shares.map((s) => s.percent));
  const intensity: Partial<Record<Muscle, number>> = {};
  for (const s of shares) intensity[s.muscle] = 0.3 + 0.7 * (s.percent / top);
  return (
    <View className="flex-row justify-center gap-4" accessible={false}>
      <Figure side="front" intensity={intensity} background={background} height={height} fade={fade} paint={paint} />
      <Figure side="back" intensity={intensity} background={background} height={height} fade={fade} paint={paint} />
    </View>
  );
}

/**
 * What a session trains, drawn on a body: front and back, each muscle lit in proportion to its
 * share of the work, with the percentages listed under it. Tap a muscle in the list to see just
 * that one on the figure.
 *
 * `items` is each exercise with its number of sets — planned sets for a scheduled day, logged sets
 * for a finished session. The shares are muscleShare's: each set split among the muscles it trains.
 */
export default function MuscleMap({
  items,
  label = 'Muscles worked',
  background = colors.surfaceSolid,
  height = 220,
  showList = true,
}: {
  items: { exercise: Pick<Exercise, 'id' | 'category'>; sets: number }[];
  label?: string;
  /** The colour behind the map — muscle outlines are drawn in it. */
  background?: string;
  /** Height of each figure. */
  height?: number;
  /** The tappable list of muscles under the figures; off for a picture, like the share card. */
  showList?: boolean;
  /** Accepted for compatibility with the bar list; every worked muscle is listed. */
  limit?: number;
}) {
  const share = muscleShare(items);
  const [focus, setFocus] = useState<Muscle | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const key = share.map((s) => `${s.muscle}${s.percent}`).join();

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 700, delay: 150, useNativeDriver: true }).start();
  }, [fade, key]);
  useEffect(() => setFocus(null), [key]);

  if (share.length === 0) return null;
  const top = share[0].percent;
  // Brightness follows each muscle's share of the most-worked one; the faintest stays visible.
  const intensity: Partial<Record<Muscle, number>> = {};
  for (const s of share) {
    if (focus && s.muscle !== focus) continue;
    intensity[s.muscle] = focus ? 1 : 0.3 + 0.7 * (s.percent / top);
  }

  return (
    <View accessibilityLabel={`${label}: ${share.map((s) => `${MUSCLE_LABELS[s.muscle]} ${s.percent}%`).join(', ')}`}>
      <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
        {label}
      </Text>
      <View className="gap-3">
        <View className="flex-row justify-center gap-4">
          <Figure side="front" intensity={intensity} background={background} height={height} fade={fade} />
          <Figure side="back" intensity={intensity} background={background} height={height} fade={fade} />
        </View>
        {showList && <View className="flex-row flex-wrap justify-center gap-2" accessibilityRole="radiogroup" accessibilityLabel="Show one muscle">
          {share.map((s) => {
            const selected = focus === s.muscle;
            const dim = focus !== null && !selected;
            return (
              <PressableScale
                key={s.muscle}
                hapticStyle="selection"
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityLabel={`${MUSCLE_LABELS[s.muscle]} ${s.percent}%`}
                onPress={() => setFocus(selected ? null : s.muscle)}
                className="flex-row items-center gap-2 px-3 py-1.5 rounded-full border"
                style={{
                  borderColor: selected ? colors.brandPrimary : colors.gridline,
                  backgroundColor: selected ? tint(0.14) : 'transparent',
                  opacity: dim ? 0.45 : 1,
                }}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brandPrimary, opacity: 0.3 + 0.7 * (s.percent / top) }} />
                <Text className="text-sm" numberOfLines={1} style={{ color: colors.textSecondary }}>
                  {MUSCLE_LABELS[s.muscle]}
                </Text>
                <Text className="text-sm font-bold" style={{ color: colors.textPrimary, fontVariant: ['tabular-nums'] }}>
                  {s.percent}%
                </Text>
              </PressableScale>
            );
          })}
        </View>}
      </View>
    </View>
  );
}
