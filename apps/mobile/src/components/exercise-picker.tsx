import { useMemo, useState } from 'react';
import { PlayCircle, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { Exercise, Muscle } from '@fittrack/shared';
import { EXERCISE_LIBRARY, MOVEMENT_PATTERN, MUSCLES, MUSCLE_LABELS, colors, exercisesForMuscle, musclesFor } from '@fittrack/shared';
import ExerciseVideoModal from './exercise-video-modal';
import PressableScale from './ui/pressable-scale';

export interface PickerAction {
  key: string;
  label: string;
}

/**
 * Choose an exercise by the muscle it works — for swapping one out, or adding one to a day.
 *
 * Opens filtered to the muscle that matters (the swapped exercise's main target), with the other
 * muscles one tap away. Each muscle lists what trains it as the main target first, then what works
 * it as a helper. Every row has its demo, so the choice can be made on how it's done, not just its
 * name. `actions` are the buttons once something is chosen ("Just today" / "In my plan too").
 */
export default function ExercisePicker({
  title,
  like,
  initialMuscle,
  exclude = [],
  actions,
  onPick,
  onClose,
}: {
  title: string;
  /** The exercise being swapped out, if any: decides the default muscle and ranks close substitutes first. */
  like?: Exercise;
  initialMuscle?: Muscle | null;
  exclude?: string[];
  actions: PickerAction[];
  onPick: (exercise: Exercise, action: string) => void;
  onClose: () => void;
}) {
  const startMuscle = initialMuscle !== undefined ? initialMuscle : like ? (musclesFor(like)?.primary[0] ?? null) : null;
  const [muscle, setMuscle] = useState<Muscle | null>(startMuscle);
  const [chosen, setChosen] = useState<Exercise | null>(null);
  const [demo, setDemo] = useState<Exercise | null>(null);

  const groups = useMemo(() => {
    const main = exercisesForMuscle(muscle, EXERCISE_LIBRARY, like, exclude);
    const helpers = muscle ? exercisesForMuscle(muscle, EXERCISE_LIBRARY, like, exclude, 'secondary') : [];
    return [
      { heading: muscle ? `Works your ${MUSCLE_LABELS[muscle].toLowerCase()} most` : 'All exercises', items: main },
      { heading: muscle ? `Also works your ${MUSCLE_LABELS[muscle].toLowerCase()}` : '', items: helpers },
    ].filter((g) => g.items.length > 0);
  }, [muscle, like, exclude]);
  const pattern = like ? MOVEMENT_PATTERN[like.id] : undefined;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-center justify-between px-5 pt-5 pb-3">
          <View className="flex-1 min-w-0 mr-2">
            <Text className="font-semibold" style={{ color: colors.textPrimary }} numberOfLines={1}>
              {title}
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Filter by the muscle you want to work.
            </Text>
          </View>
          <PressableScale accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="p-1">
            <X size={18} color={colors.textPrimary} />
          </PressableScale>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 12 }}
          accessibilityRole="radiogroup" accessibilityLabel="Muscle">
          {[null, ...MUSCLES].map((m) => {
            const selected = m === muscle;
            return (
              <PressableScale
                key={m ?? 'all'}
                hapticStyle="selection"
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => {
                  setMuscle(m);
                  setChosen(null);
                }}
                className="px-3.5 py-1.5 rounded-full border"
                style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.12)' : 'transparent' }}
              >
                <Text className="text-xs font-medium" style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                  {m ? MUSCLE_LABELS[m] : 'All'}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingBottom: 120, gap: 16 }}>
          {groups.length === 0 && (
            <Text className="text-sm" style={{ color: colors.textMuted }}>
              Nothing else in the library works this muscle in a way that fits here.
            </Text>
          )}
          {groups.map((g) => (
            <View key={g.heading} className="gap-2">
              <Text className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
                {g.heading}
              </Text>
              {g.items.map((e) => {
                const selected = chosen?.id === e.id;
                const targets = musclesFor(e);
                const close = !!pattern && MOVEMENT_PATTERN[e.id] === pattern;
                return (
                  <PressableScale
                    key={e.id}
                    hapticStyle="selection"
                    accessibilityRole="button"
                    accessibilityLabel={`Choose ${e.name}`}
                    accessibilityState={{ selected }}
                    onPress={() => setChosen(e)}
                    className="flex-row items-center gap-3 p-3 rounded-2xl border"
                    style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.08)' : colors.chartSurface }}
                  >
                    <View className="flex-1 min-w-0">
                      <View className="flex-row items-center gap-1.5 flex-wrap">
                        <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                          {e.name}
                        </Text>
                        {close && (
                          <Text className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ color: colors.brandPrimary, backgroundColor: 'rgba(34,211,238,0.12)' }}>
                            Same movement
                          </Text>
                        )}
                      </View>
                      <Text className="text-xs" style={{ color: colors.textMuted }} numberOfLines={1}>
                        {e.equipment}
                        {e.reps ? ` · ${e.reps}` : ''}
                        {targets ? ` · ${targets.primary.map((m) => MUSCLE_LABELS[m]).join(', ')}` : ''}
                      </Text>
                    </View>
                    <PressableScale accessibilityLabel={`Watch ${e.name} demo`} accessibilityRole="button" onPress={() => setDemo(e)} className="p-1.5">
                      <PlayCircle size={20} color={colors.brandPrimary} />
                    </PressableScale>
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {chosen && (
          <View className="absolute left-0 right-0 bottom-0 px-5 pt-3 pb-8 gap-2 border-t" style={{ backgroundColor: colors.background, borderColor: colors.gridline }}>
            <Text className="text-xs" style={{ color: colors.textMuted }} numberOfLines={1}>
              {like ? `${like.name} → ` : ''}
              <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{chosen.name}</Text>
            </Text>
            <View className="flex-row gap-2">
              {actions.map((a, i) => (
                <PressableScale
                  key={a.key}
                  hapticStyle="success"
                  accessibilityRole="button"
                  onPress={() => onPick(chosen, a.key)}
                  className="flex-1 py-3 rounded-full items-center border"
                  style={i === 0 ? { backgroundColor: colors.brandPrimaryDark, borderColor: colors.brandPrimaryDark } : { borderColor: colors.gridline }}
                >
                  <Text className="text-sm font-semibold" style={{ color: i === 0 ? '#fff' : colors.textPrimary }}>
                    {a.label}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </View>
        )}
        {demo && <ExerciseVideoModal exercise={demo} onClose={() => setDemo(null)} />}
      </View>
    </Modal>
  );
}
