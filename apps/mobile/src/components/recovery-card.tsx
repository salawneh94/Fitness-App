import { useState } from 'react';
import { Text, View } from 'react-native';
import type { MuscleRecovery, RecoveryStatus } from '@fittrack/shared';
import { colors, parseISODate, readyWhen, todayISO } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { useRecovery } from '@/hooks/use-recovery';
import Card from './ui/card';
import PressableScale from './ui/pressable-scale';
import { BodyFigures } from './muscle-map';

const colorOf = (s: RecoveryStatus) => (s === 'ready' ? colors.statusGood : s === 'nearly' ? colors.statusWarning : colors.statusCritical);
const LEGEND: { status: RecoveryStatus; label: string }[] = [
  { status: 'ready', label: 'Ready' },
  { status: 'nearly', label: 'Ready tomorrow' },
  { status: 'tired', label: 'Needs longer' },
];
const SHOWN = 4;

function Row({ r, today }: { r: MuscleRecovery; today: string }) {
  const last = r.lastTrained!;
  const when = last.date === today ? 'today' : parseISODate(last.date).toLocaleDateString('en-US', { weekday: 'long' });
  const sets = last.sets < 2 ? 'a little work' : `about ${Math.round(last.sets)} sets`;
  return (
    <View className="gap-1" accessible accessibilityLabel={`${r.label}: ${readyWhen(r, today)}, ${r.percent}% recovered`}>
      <View className="flex-row items-baseline justify-between gap-2">
        <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>{r.label}</Text>
        <Text className="text-xs font-medium" style={{ color: colorOf(r.status) }}>{readyWhen(r, today).replace(/^r/, 'R')}</Text>
      </View>
      <View className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.gridline }}>
        <View className="h-full rounded-full" style={{ width: `${Math.max(5, r.percent)}%`, backgroundColor: colorOf(r.status) }} />
      </View>
      <Text className="text-xs" style={{ color: colors.textMuted }}>Last worked {when}, {sets}</Text>
    </View>
  );
}

/** The body, coloured by what's ready to train, and when the rest will be. */
export default function RecoveryCard() {
  const map = useRecovery();
  const hasLogs = useAppStore((s) => s.workoutLogs.length > 0);
  const [all, setAll] = useState(false);
  const today = todayISO();
  if (!hasLogs) return null;
  const waiting = map.filter((r) => r.status !== 'ready').sort((a, b) => b.daysLeft - a.daysLeft || a.percent - b.percent);
  const ready = map.filter((r) => r.status === 'ready');
  const shown = all ? waiting : waiting.slice(0, SHOWN);
  return (
    <Card title="Muscle recovery">
      <View className="gap-4">
        <BodyFigures
          shares={map.map((r) => ({ muscle: r.muscle, percent: 100 }))}
          paint={Object.fromEntries(map.map((r) => [r.muscle, colorOf(r.status)]))}
          background={colors.surfaceSolid}
          height={200}
        />
        <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
          {LEGEND.map((l) => (
            <View key={l.status} className="flex-row items-center gap-1.5">
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colorOf(l.status) }} />
              <Text className="text-xs" style={{ color: colors.textSecondary }}>{l.label}</Text>
            </View>
          ))}
        </View>
        {waiting.length === 0 ? (
          <Text className="text-sm text-center" style={{ color: colors.textPrimary }}>Everything is recovered. Train whatever you like.</Text>
        ) : (
          <View className="gap-3">
            {shown.map((r) => <Row key={r.muscle} r={r} today={today} />)}
            {waiting.length > SHOWN && (
              <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={() => setAll((a) => !a)} className="self-start py-1">
                <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>{all ? 'Show fewer' : `Show ${waiting.length - SHOWN} more`}</Text>
              </PressableScale>
            )}
            {ready.length > 0 && (
              <Text className="text-sm" style={{ color: colors.textSecondary }} accessibilityLabel={`Ready now: ${ready.map((r) => r.label).join(', ')}`}>
                <Text style={{ color: colors.statusGood, fontWeight: '600' }}>Ready now: </Text>
                {ready.map((r) => r.label.toLowerCase()).join(', ')}
              </Text>
            )}
          </View>
        )}
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          An estimate from your logged sets, sleep and how sessions felt. How you feel comes first.
        </Text>
      </View>
    </Card>
  );
}
