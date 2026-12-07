import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, PlayCircle, Plus, Repeat, Trash2, X, Zap } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import type { Exercise, ScheduledWorkout, UnitSystem, Weekday } from '@fittrack/shared';
import {
  MUSCLE_LABELS,
  REST_OPTIONS,
  colors,
  defaultRestSec,
  displayWeight,
  formatRest,
  lastPerformance,
  musclesFor,
  parseRepRange,
  suggestNextLoad,
  findExercise,
  moveUp,
  progressionOf,
  weightUnitLabel,
} from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import ExercisePicker from './exercise-picker';
import ExerciseVideoModal from './exercise-video-modal';
import MuscleMap from './muscle-map';
import TextField from './ui/text-field';
import PressableScale from './ui/pressable-scale';

const DEFAULT_SETS = 3;

/** "8-12/leg" → { min 8, max 12, suffix "/leg" }; timed or free-text reps come back null. */
function splitReps(reps: string | undefined) {
  const range = parseRepRange(reps);
  if (!range || !reps) return null;
  const suffix = reps.replace(/^[\d\s-]+/, '');
  return { ...range, suffix };
}
const joinReps = (min: number, max: number, suffix: string) => `${min === max ? min : `${min}-${max}`}${suffix}`;

/**
 * One day of the schedule: what's on it, and everything that can be changed about it.
 *
 * Until now a day was read-only, and "Edit" rebuilt it from the library — so sets, reps and rest
 * were whatever the plan said, and editing the day threw any swap away. Here each exercise carries
 * its own sets, rep range and rest, can be swapped for another that works the same muscle, moved,
 * removed, or watched; and the day shows what it trains, and what to lift on each exercise next
 * given how the last session went. Changes save as they're made.
 */
export default function WorkoutDaySheet({
  day,
  unit,
  onClose,
  onStart,
  onLogDone,
}: {
  day: Weekday;
  unit: UnitSystem;
  onClose: () => void;
  onStart: (w: ScheduledWorkout) => void;
  onLogDone: (w: ScheduledWorkout) => void;
}) {
  const schedule = useAppStore((s) => s.scheduledWorkouts);
  const setScheduledWorkouts = useAppStore((s) => s.setScheduledWorkouts);
  const workout = schedule.find((w) => w.day === day);

  const [editing, setEditing] = useState<string | null>(null);
  const [picking, setPicking] = useState<{ mode: 'swap'; exercise: Exercise } | { mode: 'add' } | null>(null);
  const [demo, setDemo] = useState<Exercise | null>(null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(workout?.name ?? '');

  function save(next: ScheduledWorkout | null) {
    const others = schedule.filter((w) => w.day !== day);
    setScheduledWorkouts(next ? [...others, next] : others);
  }
  function update(change: (w: ScheduledWorkout) => ScheduledWorkout) {
    const base = workout ?? { id: randomUUID(), day, name: name.trim() || 'Workout', exercises: [] };
    save(change(base));
  }
  const setExercises = (fn: (list: Exercise[]) => Exercise[]) => update((w) => ({ ...w, exercises: fn(w.exercises) }));
  const patchExercise = (id: string, patch: Partial<Exercise>) => setExercises((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const planned = useMemo(
    () => (workout?.exercises ?? []).map((e) => ({ exercise: e, sets: e.sets ?? DEFAULT_SETS })),
    [workout]
  );

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 20, paddingBottom: 140, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 min-w-0">
              <Text className="text-xs font-semibold" style={{ color: colors.textMuted }}>
                {day}
              </Text>
              {naming ? (
                <View className="flex-row items-center gap-2 mt-1">
                  <View className="flex-1">
                    <TextField value={name} onChangeText={setName} placeholder="e.g. Push Day" autoFocus accessibilityLabel="Workout name" />
                  </View>
                  <PressableScale
                    accessibilityLabel="Save name"
                    accessibilityRole="button"
                    onPress={() => {
                      if (name.trim()) update((w) => ({ ...w, name: name.trim() }));
                      setNaming(false);
                    }}
                    className="p-2"
                  >
                    <Check size={20} color={colors.brandPrimary} />
                  </PressableScale>
                </View>
              ) : (
                <PressableScale accessibilityRole="button" accessibilityLabel={`Rename ${workout?.name ?? 'workout'}`} onPress={() => setNaming(true)} className="flex-row items-center gap-2" disabled={!workout}>
                  <Text className="text-xl font-bold" style={{ color: colors.textPrimary }}>
                    {workout?.name ?? 'Rest day'}
                  </Text>
                  {workout && <Pencil size={14} color={colors.textMuted} />}
                </PressableScale>
              )}
              {workout && (
                <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                  {workout.exercises.length} exercises · {planned.reduce((s, p) => s + p.sets, 0)} sets
                </Text>
              )}
            </View>
            <PressableScale accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="p-1">
              <X size={20} color={colors.textPrimary} />
            </PressableScale>
          </View>

          {workout && planned.length > 0 && (
            <View className="rounded-2xl p-4" style={{ backgroundColor: colors.chartSurface }}>
              <MuscleMap items={planned} label="This workout trains" />
            </View>
          )}

          {!workout && (
            <View className="items-center py-6 gap-3">
              <Text className="text-sm text-center" style={{ color: colors.textMuted }}>
                Nothing scheduled. Add an exercise to make this a training day.
              </Text>
            </View>
          )}

          {workout?.exercises.map((e, i) => (
            <ExerciseCard
              key={e.id}
              exercise={e}
              index={i}
              count={workout.exercises.length}
              unit={unit}
              editing={editing === e.id}
              onToggleEdit={() => setEditing(editing === e.id ? null : e.id)}
              onPatch={(p) => patchExercise(e.id, p)}
              onSwap={() => setPicking({ mode: 'swap', exercise: e })}
              onMoveUp={(next) => setExercises((list) => list.map((x) => (x.id === e.id ? { ...next, sets: x.sets ?? next.sets, restSec: x.restSec } : x)))}
              onDemo={() => setDemo(e)}
              onMove={(dir) =>
                setExercises((list) => {
                  const next = [...list];
                  const j = i + dir;
                  if (j < 0 || j >= next.length) return list;
                  [next[i], next[j]] = [next[j], next[i]];
                  return next;
                })
              }
              onRemove={() => {
                const left = workout.exercises.filter((x) => x.id !== e.id);
                save(left.length > 0 ? { ...workout, exercises: left } : null);
              }}
            />
          ))}

          <PressableScale
            hapticStyle="selection"
            accessibilityRole="button"
            onPress={() => setPicking({ mode: 'add' })}
            className="flex-row items-center justify-center gap-2 py-3 rounded-2xl border"
            style={{ borderColor: colors.gridline, borderStyle: 'dashed' }}
          >
            <Plus size={16} color={colors.brandPrimary} />
            <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
              Add exercise
            </Text>
          </PressableScale>
        </ScrollView>

        {/* Logging as done works for any scheduled day, even one with no exercises listed (a class,
            a sport); starting the guided workout needs something to guide. */}
        {workout && (
          <View className="absolute left-0 right-0 bottom-0 flex-row gap-2 px-5 pt-3 pb-8 border-t" style={{ backgroundColor: colors.background, borderColor: colors.gridline }}>
            <PressableScale hapticStyle="success" accessibilityRole="button" onPress={() => onLogDone(workout)} className="flex-1 py-3 rounded-full items-center border" style={{ borderColor: colors.brandPrimaryDark }}>
              <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
                Log as done
              </Text>
            </PressableScale>
            {workout.exercises.length > 0 && (
              <PressableScale hapticStyle="success" accessibilityRole="button" onPress={() => onStart(workout)} className="flex-1 flex-row items-center justify-center gap-1.5 py-3 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
                <Zap size={15} color="white" />
                <Text className="text-white text-sm font-semibold">Start workout</Text>
              </PressableScale>
            )}
          </View>
        )}

        {picking && (
          <ExercisePicker
            title={picking.mode === 'swap' ? `Swap ${picking.exercise.name}` : `Add to ${workout?.name ?? day}`}
            like={picking.mode === 'swap' ? picking.exercise : undefined}
            exclude={(workout?.exercises ?? []).map((e) => e.id)}
            actions={[{ key: 'go', label: picking.mode === 'swap' ? 'Swap it in' : 'Add to workout' }]}
            onClose={() => setPicking(null)}
            onPick={(chosen) => {
              if (picking.mode === 'swap') {
                // The slot keeps its sets and rest; reps come from the new exercise, since 8–12 on a
                // cable fly isn't 6–10 on a barbell press.
                const old = picking.exercise;
                setExercises((list) => list.map((e) => (e.id === old.id ? { ...chosen, sets: old.sets ?? chosen.sets, restSec: old.restSec } : e)));
              } else {
                setExercises((list) => [...list, { ...chosen, sets: chosen.sets ?? DEFAULT_SETS }]);
              }
              setPicking(null);
            }}
          />
        )}
        {demo && <ExerciseVideoModal exercise={demo} onClose={() => setDemo(null)} />}
      </View>
    </Modal>
  );
}

function ExerciseCard({
  exercise: e,
  index,
  count,
  unit,
  editing,
  onToggleEdit,
  onPatch,
  onSwap,
  onMoveUp,
  onDemo,
  onMove,
  onRemove,
}: {
  exercise: Exercise;
  index: number;
  count: number;
  unit: UnitSystem;
  editing: boolean;
  onToggleEdit: () => void;
  onPatch: (p: Partial<Exercise>) => void;
  onSwap: () => void;
  /** Calisthenics: replace this exercise with the next variation in its progression. */
  onMoveUp: (next: Exercise) => void;
  onDemo: () => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const deload = useAppStore((s) => s.deloads.find((d) => d.exerciseId === e.id));
  const sets = e.sets ?? DEFAULT_SETS;
  const rest = e.restSec ?? defaultRestSec(e);
  const reps = splitReps(e.reps);
  const targets = musclesFor(e);
  const fmt = (kg: number) => `${Math.round(displayWeight(kg, unit) * 10) / 10} ${weightUnitLabel(unit)}`;

  const suggestion = useMemo(() => {
    const last = lastPerformance(workoutLogs, e.id);
    return last ? suggestNextLoad(last, e, workoutLogs, deload) : null;
  }, [workoutLogs, e, deload]);
  // Bodyweight progressions move up a variation rather than add weight.
  const stepTo = useMemo(() => {
    const step = moveUp(e, lastPerformance(workoutLogs, e.id)?.log.sets ?? []);
    return step ? { exercise: findExercise(step.nextId), earned: step.earned } : null;
  }, [workoutLogs, e]);
  const place = progressionOf(e.id);

  return (
    <View className="rounded-2xl p-4" style={{ backgroundColor: colors.chartSurface }}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1 min-w-0">
          <Text className="text-base font-semibold" style={{ color: colors.textPrimary }}>
            {e.name}
          </Text>
          <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }} numberOfLines={2}>
            {e.equipment}
            {targets ? ` · ${targets.primary.map((m) => MUSCLE_LABELS[m]).join(', ')}` : ''}
          </Text>
        </View>
        <PressableScale accessibilityLabel={`Watch ${e.name} demo`} accessibilityRole="button" onPress={onDemo} className="flex-row items-center gap-1 py-1">
          <PlayCircle size={18} color={colors.brandPrimary} />
          <Text className="text-xs font-semibold" style={{ color: colors.brandPrimary }}>
            Demo
          </Text>
        </PressableScale>
      </View>

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Edit sets, reps and rest for ${e.name}`}
        accessibilityState={{ expanded: editing }}
        onPress={onToggleEdit}
        className="flex-row items-center justify-between mt-3 px-3 py-2.5 rounded-xl"
        style={{ backgroundColor: colors.background }}
      >
        <Text className="text-sm" style={{ color: colors.textPrimary }}>
          <Text style={{ fontWeight: '700' }}>{sets}</Text> sets × <Text style={{ fontWeight: '700' }}>{e.reps ?? '—'}</Text>
          <Text style={{ color: colors.textMuted }}> · rest {formatRest(rest)}</Text>
        </Text>
        <Pencil size={14} color={colors.textMuted} />
      </PressableScale>

      {editing && (
        <View className="mt-3 gap-3">
          <Stepper label="Sets" value={sets} min={1} max={10} onChange={(v) => onPatch({ sets: v })} />
          {reps ? (
            <>
              <Stepper label="Reps from" value={reps.min} min={1} max={reps.max} onChange={(v) => onPatch({ reps: joinReps(v, reps.max, reps.suffix) })} />
              <Stepper label="Reps up to" value={reps.max} min={reps.min} max={50} onChange={(v) => onPatch({ reps: joinReps(reps.min, v, reps.suffix) })} />
            </>
          ) : (
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Timed: {e.reps ?? e.notes ?? 'as prescribed'}.
            </Text>
          )}
          <View>
            <Text className="text-xs mb-1.5" style={{ color: colors.textSecondary }}>
              Rest between sets
            </Text>
            <View className="flex-row flex-wrap gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={`Rest for ${e.name}`}>
              {REST_OPTIONS.map((s) => {
                const selected = s === rest;
                return (
                  <PressableScale
                    key={s}
                    hapticStyle="selection"
                    accessibilityRole="radio"
                    aria-checked={selected}
                    onPress={() => onPatch({ restSec: s })}
                    className="px-3 py-1.5 rounded-full border"
                    style={{ borderColor: selected ? colors.brandPrimary : colors.gridline, backgroundColor: selected ? 'rgba(34,211,238,0.12)' : 'transparent' }}
                  >
                    <Text className="text-xs font-medium" style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                      {formatRest(s)}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* The answer to "what do I put on the bar?", before the workout rather than only during it. */}
      {place && (
        <Text className="text-[11px] mt-2" style={{ color: colors.textMuted }}>
          {place.progression.name} progression · level {place.level} of {place.of}
        </Text>
      )}

      {stepTo?.exercise && (
        <View className="mt-3 px-3 py-2.5 rounded-xl gap-1.5" style={{ backgroundColor: 'rgba(34,211,238,0.08)' }} accessibilityLabel={`Ready to move up to ${stepTo.exercise.name}`}>
          <Text className="text-xs" style={{ color: colors.textMuted }}>
            You hit {stepTo.earned} last time.
          </Text>
          <PressableScale hapticStyle="success" accessibilityRole="button" onPress={() => onMoveUp(stepTo.exercise!)} className="self-start px-3 py-1.5 rounded-full"
            style={{ backgroundColor: colors.brandPrimaryDark }}>
            <Text className="text-xs font-semibold text-white">Move up to {stepTo.exercise.name}</Text>
          </PressableScale>
        </View>
      )}

      {suggestion && !stepTo && (
        <View className="mt-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'rgba(34,211,238,0.08)' }}>
          <Text className="text-xs" style={{ color: colors.textMuted }}>
            Last time: {suggestion.previous.weightKg > 0 ? `${fmt(suggestion.previous.weightKg)} × ` : ''}
            {suggestion.previous.reps.join(', ')}
            {suggestion.previous.weightKg > 0 ? '' : ' reps'}
          </Text>
          <Text className="text-sm font-semibold mt-0.5" style={{ color: colors.brandPrimary }}>
            {suggestion.action === 'increase_weight'
              ? `Next: ${fmt(suggestion.weightKg)} × ${suggestion.targetReps}`
              : suggestion.action === 'deload'
                ? `Next: deload to ${fmt(suggestion.weightKg)} × ${suggestion.targetReps}`
                : suggestion.action === 'add_reps'
                  ? suggestion.weightKg > 0
                    ? `Next: ${fmt(suggestion.weightKg)}, aim for ${suggestion.targetReps} reps`
                    : `Next: aim for ${suggestion.targetReps} reps`
                  : `Next: hold ${suggestion.targetReps} reps`}
          </Text>
          <Text className="text-[11px] mt-0.5" style={{ color: colors.textMuted }}>
            {suggestion.action === 'increase_weight'
              ? suggestion.overshootReps >= 2
                ? `${suggestion.overshootReps} reps past the top of the range, so a bigger jump.`
                : 'You hit the top of the range on every set.'
              : suggestion.action === 'add_reps'
                ? suggestion.weightKg > 0
                  ? 'Add reps until every set reaches the top of the range, then add weight.'
                  : place?.next
                    ? 'Add reps until every set reaches the top of the range, then move up a variation.'
                    : 'Add reps until every set reaches the top of the range.'
                : suggestion.action === 'deload'
                  ? 'A lighter session to break the plateau.'
                  : 'No weight to add — the range is topped out.'}
          </Text>
        </View>
      )}

      <View className="flex-row items-center justify-between mt-3">
        <PressableScale accessibilityRole="button" accessibilityLabel={`Swap ${e.name}`} onPress={onSwap} className="flex-row items-center gap-1.5 py-1.5 pr-2">
          <Repeat size={15} color={colors.textSecondary} />
          <Text className="text-sm" style={{ color: colors.textSecondary }}>
            Swap
          </Text>
        </PressableScale>
        <View className="flex-row items-center gap-1">
          <PressableScale accessibilityRole="button" accessibilityLabel={`Move ${e.name} up`} disabled={index === 0} onPress={() => onMove(-1)} className="p-2" style={{ opacity: index === 0 ? 0.3 : 1 }}>
            <ArrowUp size={16} color={colors.textSecondary} />
          </PressableScale>
          <PressableScale accessibilityRole="button" accessibilityLabel={`Move ${e.name} down`} disabled={index === count - 1} onPress={() => onMove(1)} className="p-2" style={{ opacity: index === count - 1 ? 0.3 : 1 }}>
            <ArrowDown size={16} color={colors.textSecondary} />
          </PressableScale>
          <PressableScale accessibilityRole="button" accessibilityLabel={`Remove ${e.name}`} hapticStyle="warning" onPress={onRemove} className="p-2">
            <Trash2 size={16} color={colors.textMuted} />
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = (delta: -1 | 1) => {
    const next = value + delta;
    const disabled = next < min || next > max;
    return (
      <PressableScale
        hapticStyle="selection"
        accessibilityRole="button"
        accessibilityLabel={`${delta > 0 ? 'More' : 'Fewer'} ${label.toLowerCase()}`}
        disabled={disabled}
        onPress={() => onChange(next)}
        className="w-10 h-10 rounded-full items-center justify-center border"
        style={{ borderColor: colors.gridline, opacity: disabled ? 0.35 : 1 }}
      >
        <Text className="text-lg" style={{ color: colors.textPrimary }}>
          {delta > 0 ? '+' : '−'}
        </Text>
      </PressableScale>
    );
  };
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm" style={{ color: colors.textSecondary }}>
        {label}
      </Text>
      <View className="flex-row items-center gap-3">
        {btn(-1)}
        <Text className="text-base font-bold w-8 text-center" style={{ color: colors.textPrimary, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${label}: ${value}`}>
          {value}
        </Text>
        {btn(1)}
      </View>
    </View>
  );
}
