import { useMemo, useState } from 'react';
import { ChevronRight, Gift } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, monthLabel, monthlyWrapped, todayISO, wrappedDue, wrappedMonths, type MonthlyWrapped } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { useAdaptiveTargets } from '@/hooks/use-adaptive-targets';
import WrappedStory from './wrapped-story';
import PressableScale from './ui/pressable-scale';

/** A month's Wrapped from everything in the store, and a way to open it. */
function useWrappedStory() {
  const profile = useAppStore((s) => s.profile)!;
  const workouts = useAppStore((s) => s.workoutLogs);
  const food = useAppStore((s) => s.foodEntries);
  const sleep = useAppStore((s) => s.sleepHistory);
  const steps = useAppStore((s) => s.stepsHistory);
  const weights = useAppStore((s) => s.weightHistory);
  const { targets } = useAdaptiveTargets(profile);
  const [open, setOpen] = useState<MonthlyWrapped | null>(null);

  const build = (month: string) =>
    monthlyWrapped({ month, workouts, food, sleep, steps, weights, bodyweightKg: profile.weightKg, targets });

  const story = open && (
    <WrappedStory
      wrapped={open}
      trainedDays={[...new Set(workouts.filter((w) => w.date.startsWith(`${open.month}-`)).map((w) => w.date))]}
      unit={profile.unitSystem}
      name={profile.name.split(' ')[0]}
      onClose={() => setOpen(null)}
    />
  );
  return { workouts, build, open: (m: string) => setOpen(build(m)), story };
}

/** Overview, in the first ten days of a month: last month's Wrapped is ready. */
export function WrappedTeaser() {
  const { workouts, build, open, story } = useWrappedStory();
  const month = wrappedDue(workouts, todayISO());
  const w = useMemo(() => (month ? build(month) : null), [month, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!month || !w) return null;
  return (
    <>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Open ${w.monthName} Wrapped`} onPress={() => open(month)} hapticStyle="success">
        <LinearGradient colors={['#7C3AED', '#DB2777', '#F59E0B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 18 }}>
          <View className="flex-row items-center gap-3">
            <Text style={{ fontSize: 40 }}>🎁</Text>
            <View className="flex-1">
              <Text className="text-xs font-extrabold uppercase text-white/85" style={{ letterSpacing: 1.5 }}>Your month, wrapped</Text>
              <Text className="text-xl font-black text-white">{w.monthName} Wrapped is here</Text>
              <Text className="text-sm text-white/90">
                {w.sessions} sessions{w.equivalent ? ` · ${w.equivalent.emoji} ${w.equivalent.text}` : ''} · and who you were this month
              </Text>
            </View>
            <ChevronRight size={20} color="#fff" />
          </View>
        </LinearGradient>
      </PressableScale>
      {story}
    </>
  );
}

/** Progress: every finished month with enough in it, to watch again. */
export function WrappedMonths() {
  const { workouts, open, story } = useWrappedStory();
  const months = wrappedMonths(workouts, todayISO()).slice(0, 12);
  if (months.length === 0) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-2">
        <Gift size={16} color={colors.textSecondary} />
        <Text className="text-base font-semibold" style={{ color: colors.textPrimary }}>Monthly Wrapped</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {months.map((m, i) => (
          <PressableScale key={m} accessibilityRole="button" accessibilityLabel={`Watch ${monthLabel(m).label} Wrapped`} onPress={() => open(m)}>
            <LinearGradient colors={i % 2 ? ['#0EA5E9', '#4F46E5'] : ['#DB2777', '#7C3AED']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 }}>
              <Text className="text-sm font-bold text-white">{monthLabel(m).label}</Text>
            </LinearGradient>
          </PressableScale>
        ))}
      </View>
      {story}
    </View>
  );
}
