import { useMemo, useState } from 'react';
import { Timer } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { ScheduledWorkout } from '@fittrack/shared';
import { colors, estimateMinutes, fitToTime } from '@fittrack/shared';
import PressableScale from './ui/pressable-scale';

const OPTIONS = [15, 20, 30, 45, 60];

/**
 * "About 50 min · Short on time?" — then pick the minutes there are, see exactly what gets cut,
 * and start that version. The plan itself is left alone: this is for today.
 */
export default function ShortOnTime({ workout, onStart }: { workout: ScheduledWorkout; onStart: (trimmed: ScheduledWorkout) => void }) {
  const full = estimateMinutes(workout.exercises);
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const options = OPTIONS.filter((m) => m < full);
  const fit = useMemo(() => (minutes ? fitToTime(workout.exercises, minutes) : null), [workout.exercises, minutes]);

  return (
    <View className="mt-3 gap-3">
      <View className="flex-row items-center justify-center gap-2">
        <Timer size={13} color={colors.textMuted} />
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          About {full} min
        </Text>
        {options.length > 0 && (
          <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={() => setOpen((o) => !o)}>
            <Text className="text-xs font-semibold" style={{ color: colors.brandPrimary }}>
              · Short on time?
            </Text>
          </PressableScale>
        )}
      </View>

      {open && (
        <View className="gap-3 p-3 rounded-2xl" style={{ backgroundColor: 'rgba(34,211,238,0.06)' }}>
          <Text className="text-xs" style={{ color: colors.textSecondary }}>
            How long have you got?
          </Text>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Minutes available">
            {options.map((m) => {
              const selected = m === minutes;
              return (
                <PressableScale
                  key={m}
                  hapticStyle="selection"
                  accessibilityRole="radio"
                  aria-checked={selected}
                  accessibilityLabel={`${m} min`}
                  onPress={() => setMinutes(m)}
                  className="px-3.5 py-1.5 rounded-full border"
                  style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.12)' : 'transparent' }}
                >
                  <Text className="text-xs font-medium" style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                    {m} min
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          {fit && (
            <View className="gap-1.5" accessibilityLabel={`Changes for ${minutes} minutes`}>
              {fit.changes.map((c) => (
                <Text key={c} className="text-xs" style={{ color: colors.textSecondary }}>
                  • {c}
                </Text>
              ))}
              <Text className="text-xs mt-1" style={{ color: colors.textMuted }}>
                {fit.fits
                  ? `${fit.exercises.length} exercises · about ${fit.minutes} min. Your plan stays as it is.`
                  : `As short as it sensibly gets: about ${fit.minutes} min.`}
              </Text>
              <PressableScale
                hapticStyle="success"
                accessibilityRole="button"
                onPress={() => onStart({ ...workout, exercises: fit.exercises })}
                className="mt-2 py-2.5 rounded-full items-center"
                style={{ backgroundColor: colors.brandPrimaryDark }}
              >
                <Text className="text-white text-sm font-semibold">Start the {minutes}-min version</Text>
              </PressableScale>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
