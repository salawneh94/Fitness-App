import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Gauge } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { Answer, CheckIn, ScheduledWorkout } from '@fittrack/shared';
import { CHECK_IN_QUESTIONS, colors, lightenSession, notReadyFor, readiness, tint, todayISO } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { useRecovery } from '@/hooks/use-recovery';
import { useCheckIn } from '@/lib/check-in';
import PressableScale from './ui/pressable-scale';

/**
 * "Feeling up to it?" — three taps before a workout, and what to do with the answer: go for it, do
 * the plan with a little held back, or a lighter version of the same session. Never in the way of
 * starting: it stays folded until it's opened.
 */
export default function ReadinessCheck({ workout, onStartLight }: { workout: ScheduledWorkout; onStartLight: (lighter: ScheduledWorkout) => void }) {
  const today = todayISO();
  const stored = useCheckIn();
  const answers: Partial<CheckIn> = stored.date === today ? stored.answers : {};
  const [open, setOpen] = useState(stored.date === today);
  const map = useRecovery();
  const sleptHours = useAppStore((s) => s.sleepHistory.find((x) => x.date === today)?.hours);
  const notReady = useMemo(() => notReadyFor(workout.exercises, map), [workout.exercises, map]);
  const full = answers.sleep && answers.soreness && answers.energy ? (answers as CheckIn) : null;
  const r = full ? readiness(full, { sleptHours, notReady }) : null;
  const light = useMemo(() => lightenSession(workout.exercises), [workout.exercises]);

  // Kept with the answers, so the workout can be logged with it.
  useEffect(() => {
    if (r && stored.score !== r.score) useCheckIn.setState({ score: r.score });
  }, [r, stored.score]);

  const answer = (key: keyof CheckIn, value: Answer) => useCheckIn.setState({ date: today, answers: { ...answers, [key]: value }, score: null });
  const tone = r ? (r.level === 'go' ? colors.statusGood : r.level === 'steady' ? colors.brandPrimary : colors.statusWarning) : colors.brandPrimary;

  return (
    <View className="mt-4 rounded-2xl" style={{ backgroundColor: tint(0.06) }}>
      <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Readiness check" aria-expanded={open} onPress={() => setOpen((o) => !o)}
        className="flex-row items-center gap-3 p-3.5">
        <Gauge size={18} color={tone} />
        <View className="flex-1">
          <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>{r ? `Readiness ${r.score}/10 · ${r.title}` : 'Feeling up to it?'}</Text>
          {!open && !r && <Text className="text-xs" style={{ color: colors.textMuted }}>Three taps to see if today is a day to push</Text>}
        </View>
        {open ? <ChevronUp size={16} color={colors.textMuted} /> : <ChevronDown size={16} color={colors.textMuted} />}
      </PressableScale>

      {open && (
        <View className="px-3.5 pb-3.5 gap-3">
          {CHECK_IN_QUESTIONS.map((q) => (
            <View key={q.key} className="flex-row items-center gap-2">
              <Text className="text-xs font-medium" style={{ color: colors.textSecondary, width: 62 }}>{q.label}</Text>
              <View className="flex-1 flex-row gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={q.label}>
                {q.options.map((label, i) => {
                  const value = (i + 1) as Answer;
                  const selected = answers[q.key] === value;
                  return (
                    <PressableScale key={label} hapticStyle="selection" accessibilityRole="radio" aria-checked={selected} accessibilityLabel={`${q.label}: ${label}`}
                      onPress={() => answer(q.key, value)} className="flex-1 items-center py-2 rounded-xl border"
                      style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? tint(0.14) : 'transparent' }}>
                      <Text className="text-xs font-medium" numberOfLines={1} style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>{label}</Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          ))}
          {r && (
            <View className="gap-2 pt-1" accessibilityLabel={`Readiness ${r.score} out of 10`}>
              <View className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: colors.gridline }}>
                <View className="h-full rounded-full" style={{ width: `${r.score * 10}%`, backgroundColor: tone }} />
              </View>
              {r.reasons.length > 0 && <Text className="text-xs" style={{ color: colors.textMuted }}>{r.reasons.join(' · ')}</Text>}
              <Text className="text-sm" style={{ color: colors.textPrimary, lineHeight: 20 }}>{r.advice}</Text>
              {r.level === 'light' && (
                <>
                  {light.changes.map((c) => <Text key={c} className="text-xs" style={{ color: colors.textSecondary }}>• {c}</Text>)}
                  <PressableScale hapticStyle="success" accessibilityRole="button" onPress={() => onStartLight({ ...workout, exercises: light.exercises })}
                    className="items-center py-2.5 rounded-full border" style={{ borderColor: colors.statusWarning }}>
                    <Text className="text-sm font-semibold" style={{ color: colors.statusWarning }}>Start the lighter version</Text>
                  </PressableScale>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>Your plan and next weights stay as they are.</Text>
                </>
              )}
              {answers.soreness === 1 && (
                <Text className="text-xs" style={{ color: colors.textMuted }}>Sharp pain, or pain in a joint, isn’t soreness. Skip what hurts and get it checked.</Text>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
