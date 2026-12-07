import { useMemo, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { Check, ChevronRight, PlayCircle, Search, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { EquipmentKind, Exercise, Muscle, MuscleGroup, Weekday } from '@fittrack/shared';
import { EQUIPMENT_KINDS, EXERCISE_LIBRARY, MUSCLE_GROUPS, MUSCLE_LABELS, browseExercises, colors, musclesFor } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import ExerciseVideoModal from './exercise-video-modal';
import MuscleMap from './muscle-map';
import TextField from './ui/text-field';
import PressableScale from './ui/pressable-scale';

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES: Record<Weekday, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

function Chip({ label, selected, onPress, a11y }: { label: string; selected: boolean; onPress: () => void; a11y?: string }) {
  return (
    <PressableScale
      hapticStyle="selection"
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      className="px-3.5 py-1.5 rounded-full border"
      style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.12)' : 'transparent' }}
    >
      <Text className="text-xs font-medium" style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
        {label}
      </Text>
    </PressableScale>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
      accessibilityRole="radiogroup" accessibilityLabel={label}>
      {children}
    </ScrollView>
  );
}

/**
 * Every exercise in the app, by body part, muscle and kit: Back → Lower back → Machine finds the
 * back-extension machine. Each opens with the muscles it works on the body, its demo, and a way
 * to add it to any day of the week.
 */
export default function ExerciseLibrary({ onClose }: { onClose: () => void }) {
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [kit, setKit] = useState<EquipmentKind | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Exercise | null>(null);
  const [demo, setDemo] = useState<Exercise | null>(null);

  const groupDef = MUSCLE_GROUPS.find((g) => g.id === group);
  const result = useMemo(() => browseExercises(EXERCISE_LIBRARY, { group, muscle, equipment: kit, query }), [group, muscle, kit, query]);
  const target = muscle ? MUSCLE_LABELS[muscle].toLowerCase() : groupDef ? groupDef.label.toLowerCase() : null;

  const sections = [
    { heading: target && group !== 'cardio' ? `Works your ${target} most` : `${result.main.length} exercises`, items: result.main },
    { heading: target ? `Also works your ${target}` : '', items: result.also },
  ].filter((s) => s.items.length > 0);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-center justify-between px-5 pt-5 pb-3">
          <View>
            <Text className="text-xl font-bold" style={{ color: colors.textPrimary }} accessibilityRole="header">
              Exercise library
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              {EXERCISE_LIBRARY.length} exercises · filter by muscle and equipment
            </Text>
          </View>
          <PressableScale accessibilityLabel="Close library" accessibilityRole="button" onPress={onClose} className="p-1">
            <X size={20} color={colors.textPrimary} />
          </PressableScale>
        </View>

        <View className="px-5 pb-3">
          <View className="flex-row items-center gap-2 px-3 rounded-2xl border" style={{ borderColor: colors.gridline, backgroundColor: colors.chartSurface }}>
            <Search size={16} color={colors.textMuted} />
            <View className="flex-1">
              <TextField value={query} onChangeText={setQuery} placeholder="Search, e.g. cable fly" accessibilityLabel="Search exercises"
                style={{ borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0 }} />
            </View>
          </View>
        </View>

        <View className="gap-2 pb-3">
          <ChipRow label="Body part">
            <Chip label="All" selected={group === null} onPress={() => { setGroup(null); setMuscle(null); }} a11y="All body parts" />
            {MUSCLE_GROUPS.map((g) => (
              <Chip key={g.id} label={g.label} selected={group === g.id} onPress={() => { setGroup(g.id); setMuscle(null); }} />
            ))}
          </ChipRow>
          {groupDef && groupDef.muscles.length > 1 && (
            <ChipRow label="Muscle">
              <Chip label={`All ${groupDef.label.toLowerCase()}`} selected={muscle === null} onPress={() => setMuscle(null)} />
              {groupDef.muscles.map((m) => (
                <Chip key={m} label={MUSCLE_LABELS[m]} selected={muscle === m} onPress={() => setMuscle(m)} />
              ))}
            </ChipRow>
          )}
          {group !== 'cardio' && (
            <ChipRow label="Equipment">
              <Chip label="Any kit" selected={kit === null} onPress={() => setKit(null)} />
              {EQUIPMENT_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kit === k.id} onPress={() => setKit(k.id)} />
              ))}
            </ChipRow>
          )}
        </View>

        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingBottom: 60, gap: 16 }} keyboardShouldPersistTaps="handled">
          {sections.length === 0 && (
            <Text className="text-sm" style={{ color: colors.textMuted }}>
              Nothing matches. Try another muscle or kit, or fewer words.
            </Text>
          )}
          {sections.map((s) => (
            <View key={s.heading} className="gap-2">
              <Text className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
                {s.heading}
              </Text>
              {s.items.map((e) => {
                const m = musclesFor(e);
                return (
                  <PressableScale
                    key={e.id}
                    hapticStyle="selection"
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${e.name}`}
                    onPress={() => setOpen(e)}
                    className="flex-row items-center gap-3 p-3 rounded-2xl"
                    style={{ backgroundColor: colors.chartSurface }}
                  >
                    <View className="flex-1 min-w-0">
                      <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                        {e.name}
                      </Text>
                      <Text className="text-xs" style={{ color: colors.textMuted }} numberOfLines={1}>
                        {e.equipment}
                        {m ? ` · ${m.primary.map((x) => MUSCLE_LABELS[x]).join(', ')}` : ''}
                      </Text>
                    </View>
                    <PressableScale accessibilityLabel={`Watch ${e.name} demo`} accessibilityRole="button" onPress={() => setDemo(e)} className="p-1.5">
                      <PlayCircle size={20} color={colors.brandPrimary} />
                    </PressableScale>
                    <ChevronRight size={16} color={colors.textMuted} />
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {open && <ExerciseDetail exercise={open} onClose={() => setOpen(null)} onDemo={() => setDemo(open)} />}
        {demo && <ExerciseVideoModal exercise={demo} onClose={() => setDemo(null)} />}
      </View>
    </Modal>
  );
}

/** One exercise: what it works, its demo, and which day to put it on. */
function ExerciseDetail({ exercise, onClose, onDemo }: { exercise: Exercise; onClose: () => void; onDemo: () => void }) {
  const schedule = useAppStore((s) => s.scheduledWorkouts);
  const setScheduledWorkouts = useAppStore((s) => s.setScheduledWorkouts);
  const [added, setAdded] = useState<string | null>(null);

  function addTo(day: Weekday) {
    const existing = schedule.find((w) => w.day === day);
    if (existing?.exercises.some((e) => e.id === exercise.id)) {
      setAdded(`Already in ${DAY_NAMES[day]}'s ${existing.name}`);
      return;
    }
    const { videoId: _v, ...entry } = exercise;
    const next = existing
      ? { ...existing, exercises: [...existing.exercises, entry] }
      : { id: randomUUID(), day, name: 'Workout', exercises: [entry] };
    setScheduledWorkouts([...schedule.filter((w) => w.day !== day), next]);
    setAdded(`Added to ${DAY_NAMES[day]}'s ${next.name}`);
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 20, paddingBottom: 60, gap: 18 }}>
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-xl font-bold" style={{ color: colors.textPrimary }} accessibilityRole="header">
                {exercise.name}
              </Text>
              <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                {exercise.equipment}
                {exercise.sets && exercise.reps ? ` · ${exercise.sets} × ${exercise.reps}` : exercise.notes ? ` · ${exercise.notes}` : ''}
              </Text>
            </View>
            <PressableScale accessibilityLabel="Close exercise" accessibilityRole="button" onPress={onClose} className="p-1">
              <X size={20} color={colors.textPrimary} />
            </PressableScale>
          </View>

          <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`Watch ${exercise.name} demo`} onPress={onDemo}
            className="flex-row items-center justify-center gap-2 py-3 rounded-2xl" style={{ backgroundColor: 'rgba(34,211,238,0.10)' }}>
            <PlayCircle size={18} color={colors.brandPrimary} />
            <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
              Watch how it's done
            </Text>
          </PressableScale>

          {exercise.category !== 'cardio' && (
            <View className="p-4 rounded-2xl" style={{ backgroundColor: colors.chartSurface }}>
              <MuscleMap items={[{ exercise, sets: 1 }]} label="Works" height={200} />
            </View>
          )}

          <View>
            <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
              Add to a day
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const w = schedule.find((x) => x.day === d);
                return (
                  <PressableScale
                    key={d}
                    hapticStyle="success"
                    accessibilityRole="button"
                    accessibilityLabel={`Add to ${DAY_NAMES[d]}: ${w ? w.name : 'rest day'}`}
                    onPress={() => addTo(d)}
                    className="items-center px-3 py-2 rounded-2xl border"
                    style={{ borderColor: colors.gridline, minWidth: 64 }}
                  >
                    <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
                      {d}
                    </Text>
                    <Text className="text-[10px]" style={{ color: colors.textMuted }} numberOfLines={1}>
                      {w ? w.name : 'Rest'}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            {added && (
              <View className="flex-row items-center gap-1.5 mt-3" accessibilityLiveRegion="polite">
                <Check size={14} color={colors.statusGood} />
                <Text className="text-sm" style={{ color: colors.statusGood }}>
                  {added}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
