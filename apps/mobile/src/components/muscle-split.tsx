import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import type { Exercise } from '@fittrack/shared';
import { MUSCLE_LABELS, colors, muscleShare } from '@fittrack/shared';

/**
 * How a session's work splits across muscles: one bar per muscle, biggest first.
 *
 * `items` is each exercise with its number of sets — planned sets for a scheduled day, logged sets
 * for a finished session. Muscles past `limit` fold into one "Other" line so a full-body day
 * doesn't turn into fourteen thin bars.
 */
export default function MuscleSplit({
  items,
  limit = 6,
  label = 'Muscles worked',
}: {
  items: { exercise: Pick<Exercise, 'id' | 'category'>; sets: number }[];
  limit?: number;
  label?: string;
}) {
  const share = muscleShare(items);
  if (share.length === 0) return null;
  const shown = share.slice(0, limit);
  const rest = share.slice(limit).reduce((s, r) => s + r.percent, 0);
  const rows = rest > 0 ? [...shown.map((r) => ({ key: r.muscle, name: MUSCLE_LABELS[r.muscle], percent: r.percent })), { key: 'other', name: 'Other', percent: rest }]
    : shown.map((r) => ({ key: r.muscle, name: MUSCLE_LABELS[r.muscle], percent: r.percent }));
  const top = rows[0].percent;

  return (
    <View accessibilityLabel={`${label}: ${rows.map((r) => `${r.name} ${r.percent}%`).join(', ')}`}>
      <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
        {label}
      </Text>
      <View className="gap-1.5">
        {rows.map((r, i) => (
          <Row key={r.key} name={r.name} percent={r.percent} width={r.percent / top} delay={i * 60} muted={r.key === 'other'} />
        ))}
      </View>
    </View>
  );
}

function Row({ name, percent, width, delay, muted }: { name: string; percent: number; width: number; delay: number; muted: boolean }) {
  // Bars grow in from zero when the split first appears or changes — the one bit of motion here.
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    grow.setValue(0);
    Animated.timing(grow, { toValue: width, duration: 600, delay, useNativeDriver: false }).start();
  }, [grow, width, delay]);

  return (
    <View className="flex-row items-center gap-2">
      <Text className="text-xs" numberOfLines={1} style={{ color: colors.textSecondary, width: 82 }}>
        {name}
      </Text>
      <View className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: colors.gridline }}>
        <Animated.View
          style={{
            height: '100%',
            borderRadius: 999,
            backgroundColor: muted ? colors.textMuted : colors.brandPrimary,
            width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
      <Text className="text-xs font-semibold" style={{ color: colors.textPrimary, width: 36, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {percent}%
      </Text>
    </View>
  );
}
