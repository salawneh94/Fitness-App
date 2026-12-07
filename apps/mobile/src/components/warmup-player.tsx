import { useEffect, useState } from 'react';
import { Check, ChevronLeft, Pause, Play, X } from 'lucide-react-native';
import { Modal, Text, View } from 'react-native';
import type { WarmupRoutine } from '@fittrack/shared';
import { MUSCLE_LABELS, colors, moveSeconds, tint } from '@fittrack/shared';
import PressableScale from './ui/pressable-scale';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * The warm-up, one move at a time: what to do and how, with a countdown for the timed ones and a
 * rep count for the rest. Finishing — or skipping out — goes straight into the workout.
 */
export default function WarmupPlayer({ routine, onDone, onClose }: { routine: WarmupRoutine; onDone: () => void; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const move = routine.moves[index];
  const isLast = index === routine.moves.length - 1;
  const [left, setLeft] = useState<number | null>(move.seconds ?? null);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    setLeft(move.seconds ?? null);
    setRunning(true);
  }, [move]);

  useEffect(() => {
    if (left === null || left <= 0 || !running) return;
    const id = setTimeout(() => setLeft((s) => (s === null ? s : s - 1)), 1000);
    return () => clearTimeout(id);
  }, [left, running]);

  const next = () => (isLast ? onDone() : setIndex((i) => i + 1));
  const remainingMin = Math.max(1, Math.round(routine.moves.slice(index).reduce((t, m) => t + moveSeconds(m) + 10, 0) / 60));

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.stage }}>
        <View className="flex-row items-center justify-between px-4 py-4">
          <PressableScale accessibilityLabel="Skip warm-up" accessibilityRole="button" onPress={onClose} className="p-2 -ml-2">
            <X size={20} color="white" />
          </PressableScale>
          <Text className="text-sm font-medium text-white/70">
            Warm-up {index + 1} / {routine.moves.length}
          </Text>
          <Text className="text-sm text-white/50">~{remainingMin} min left</Text>
        </View>
        <View className="px-4 mb-2 flex-row gap-1">
          {routine.moves.map((m, i) => (
            <View key={m.id} className="flex-1 h-1 rounded-full" style={{ backgroundColor: i <= index ? colors.brandPrimary : 'rgba(255,255,255,0.1)' }} />
          ))}
        </View>

        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-xs uppercase tracking-wide text-white/50 mb-2">{index === 0 ? 'Get warm' : 'Mobility'}</Text>
          <Text className="text-3xl font-bold text-white mb-3 text-center">{move.name}</Text>
          <Text className="text-base text-white/70 text-center mb-6" style={{ maxWidth: 360 }}>
            {move.cue}
          </Text>

          {left !== null ? (
            <View className="items-center mb-6">
              <Text accessibilityLabel={`Warm-up time left: ${clock(left)}`} className="text-6xl font-bold text-white" style={{ fontVariant: ['tabular-nums'] }}>
                {clock(left)}
              </Text>
              {left > 0 && (
                <PressableScale accessibilityLabel={running ? 'Pause warm-up timer' : 'Resume warm-up timer'} accessibilityRole="button" onPress={() => setRunning((r) => !r)}
                  className="mt-4 w-12 h-12 rounded-full bg-white/10 items-center justify-center">
                  {running ? <Pause size={20} color="white" /> : <Play size={20} color="white" />}
                </PressableScale>
              )}
            </View>
          ) : (
            <Text accessibilityLabel="Warm-up reps" className="text-5xl font-bold text-white mb-6">
              {move.reps}
              <Text className="text-xl font-medium text-white/60">{move.perSide ? ' each side' : ' reps'}</Text>
            </Text>
          )}

          {move.targets.length > 0 && (
            <View className="flex-row flex-wrap justify-center gap-2">
              {move.targets.map((t) => (
                <View key={t} className="px-3 py-1 rounded-full" style={{ backgroundColor: tint(0.14) }}>
                  <Text className="text-xs" style={{ color: colors.brandPrimary }}>{MUSCLE_LABELS[t]}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View className="flex-row gap-2 px-6 pb-10">
          <PressableScale accessibilityLabel="Previous move" accessibilityRole="button" disabled={index === 0} onPress={() => setIndex((i) => Math.max(0, i - 1))}
            className="px-5 py-4 rounded-full border border-white/15 flex-row items-center" style={{ opacity: index === 0 ? 0.4 : 1 }}>
            <ChevronLeft size={16} color="white" />
          </PressableScale>
          <PressableScale hapticStyle={isLast ? 'success' : 'light'} accessibilityRole="button" onPress={next}
            className="flex-1 py-4 rounded-full flex-row items-center justify-center gap-2" style={{ backgroundColor: colors.brandPrimaryDark }}>
            {left === 0 && <Check size={16} color="white" />}
            <Text className="text-base font-semibold text-white">{isLast ? 'Start workout' : left === null || left === 0 ? 'Next move' : 'Skip ahead'}</Text>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}
