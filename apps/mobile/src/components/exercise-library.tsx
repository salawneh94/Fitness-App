import { useMemo, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { Check, ChevronRight, PlayCircle, Search, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { CalisthenicsArea, EquipmentKind, Exercise, Muscle, MuscleGroup, Weekday } from '@fittrack/shared';
import { CALISTHENICS_AREAS, CALISTHENICS_EXTRAS, EQUIPMENT_KINDS, EXERCISE_LIBRARY, MUSCLE_GROUPS, MUSCLE_LABELS, PROGRESSIONS, browseExercises, colors, findExercise, musclesFor, progressionOf, tint } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import ExerciseVideoModal from './exercise-video-modal';
import MuscleMap from './muscle-map';
import FormGuide from './form-guide';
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
      style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? tint(0.12) : 'transparent' }}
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
  // Calisthenics is a way of training, not a body part: its own view, by progression.
  const [cali, setCali] = useState(false);
  const [area, setArea] = useState<CalisthenicsArea | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [kit, setKit] = useState<EquipmentKind | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Exercise | null>(null);
  const [demo, setDemo] = useState<Exercise | null>(null);

  const groupDef = MUSCLE_GROUPS.find((g) => g.id === group);
  const result = useMemo(() => browseExercises(EXERCISE_LIBRARY, { group, muscle, equipment: kit, query }), [group, muscle, kit, query]);
  const target = muscle ? MUSCLE_LABELS[muscle].toLowerCase() : groupDef ? groupDef.label.toLowerCase() : null;

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (e: Exercise) => words.every((w) => `${e.name} ${e.equipment}`.toLowerCase().includes(w));
  const sections: { heading: string; note?: string; items: Exercise[]; levels?: boolean }[] = cali
    ? [
        ...PROGRESSIONS.filter((p) => !area || p.area === area).map((p) => ({
          heading: `${p.name} progression`,
          note: p.prerequisite ? `Start once you have ${p.prerequisite}.` : 'Easiest first. Move up once you hit the top of the range on every set.',
          items: p.steps.map((id) => findExercise(id)!).filter(matches),
          levels: true,
        })),
        {
          heading: 'More bodyweight work',
          items: Object.entries(CALISTHENICS_EXTRAS)
            .filter(([, a]) => !area || a === area)
            .map(([id]) => findExercise(id)!)
            .filter(matches)
            .sort((a, b) => a.name.localeCompare(b.name)),
        },
      ].filter((s) => s.items.length > 0)
    : [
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
            <Chip label="All" selected={group === null && !cali} onPress={() => { setGroup(null); setMuscle(null); setCali(false); }} a11y="All body parts" />
            <Chip label="Calisthenics" selected={cali} onPress={() => { setCali(true); setGroup(null); setMuscle(null); setArea(null); }} />
            {MUSCLE_GROUPS.map((g) => (
              <Chip key={g.id} label={g.label} selected={group === g.id && !cali} onPress={() => { setGroup(g.id); setMuscle(null); setCali(false); }} />
            ))}
          </ChipRow>
          {cali && (
            <ChipRow label="Calisthenics area">
              <Chip label="Everything" selected={area === null} onPress={() => setArea(null)} />
              {CALISTHENICS_AREAS.map((a) => (
                <Chip key={a.id} label={a.label} selected={area === a.id} onPress={() => setArea(a.id)} />
              ))}
            </ChipRow>
          )}
          {!cali && groupDef && groupDef.muscles.length > 1 && (
            <ChipRow label="Muscle">
              <Chip label={`All ${groupDef.label.toLowerCase()}`} selected={muscle === null} onPress={() => setMuscle(null)} />
              {groupDef.muscles.map((m) => (
                <Chip key={m} label={MUSCLE_LABELS[m]} selected={muscle === m} onPress={() => setMuscle(m)} />
              ))}
            </ChipRow>
          )}
          {group !== 'cardio' && !cali && (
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
              {s.note && (
                <Text className="text-xs -mt-1" style={{ color: colors.textMuted }}>
                  {s.note}
                </Text>
              )}
              {s.items.map((e) => {
                const m = musclesFor(e);
                const level = s.levels ? progressionOf(e.id)?.level : undefined;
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
                    {level !== undefined && (
                      <View className="w-7 h-7 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.14) }}>
                        <Text className="text-xs font-bold" style={{ color: colors.brandPrimary }}>
                          {level}
                        </Text>
                      </View>
                    )}
                    <View className="flex-1 min-w-0">
                      <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                        {e.name}
                      </Text>
                      <Text className="text-xs" style={{ color: colors.textMuted }} numberOfLines={1}>
                        {e.equipment}
                        {cali && e.reps ? ` · ${e.reps}` : ''}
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

        {open && <ExerciseDetail key={open.id} exercise={open} onClose={() => setOpen(null)} onDemo={() => setDemo(open)} onOpen={setOpen} />}
        {demo && <ExerciseVideoModal exercise={demo} onClose={() => setDemo(null)} />}
      </View>
    </Modal>
  );
}

/** One exercise: what it works, its demo, and which day to put it on. */
function ExerciseDetail({ exercise, onClose, onDemo, onOpen }: { exercise: Exercise; onClose: () => void; onDemo: () => void; onOpen: (e: Exercise) => void }) {
  const place = progressionOf(exercise.id);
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
            className="flex-row items-center justify-center gap-2 py-3 rounded-2xl" style={{ backgroundColor: tint(0.10) }}>
            <PlayCircle size={18} color={colors.brandPrimary} />
            <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
              Watch how it's done
            </Text>
          </PressableScale>

          <View className="p-4 rounded-2xl" style={{ backgroundColor: colors.chartSurface }}>
            <FormGuide exerciseId={exercise.id} />
          </View>

          {place && (
            <View className="p-4 rounded-2xl gap-2" style={{ backgroundColor: colors.chartSurface }} accessibilityLabel={`${place.progression.name} progression, level ${place.level} of ${place.of}`}>
              <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
                {place.progression.name} progression · level {place.level} of {place.of}
              </Text>
              <View className="flex-row gap-1">
                {place.progression.steps.map((id, i) => (
                  <View key={id} className="flex-1 h-1.5 rounded-full" style={{ backgroundColor: i < place.level ? colors.brandPrimary : colors.gridline }} />
                ))}
              </View>
              <View className="flex-row gap-2 mt-1">
                {place.previous && (
                  <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`Easier: ${findExercise(place.previous)!.name}`}
                    onPress={() => onOpen(findExercise(place.previous!)!)} className="flex-1 p-2.5 rounded-xl border" style={{ borderColor: colors.gridline }}>
                    <Text className="text-[11px]" style={{ color: colors.textMuted }}>Easier</Text>
                    <Text className="text-sm" style={{ color: colors.textPrimary }} numberOfLines={1}>{findExercise(place.previous)!.name}</Text>
                  </PressableScale>
                )}
                {place.next && (
                  <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`Harder: ${findExercise(place.next)!.name}`}
                    onPress={() => onOpen(findExercise(place.next!)!)} className="flex-1 p-2.5 rounded-xl border" style={{ borderColor: colors.gridline }}>
                    <Text className="text-[11px]" style={{ color: colors.textMuted }}>Next step</Text>
                    <Text className="text-sm" style={{ color: colors.textPrimary }} numberOfLines={1}>{findExercise(place.next)!.name}</Text>
                  </PressableScale>
                )}
              </View>
            </View>
          )}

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
