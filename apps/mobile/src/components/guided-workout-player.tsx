import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame, Link2, Pause, Play, PlayCircle, Plus, Repeat, SkipForward, TrendingDown, Unlink, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { CardioEntry, Exercise, ExerciseLogEntry, Feel, PersonalRecord, ScheduledWorkout, SetEntry, SetKind, UnitSystem } from '@fittrack/shared';
import { colors, displayWeight, toKgFromDisplay, weightUnitLabel, tint } from '@fittrack/shared';
import {
  EXERCISE_LIBRARY,
  activityForExercise,
  cardioRecords,
  distanceUnitLabel,
  formatDistance,
  formatPace,
  toKmFromDisplay,
  deloadWeight,
  findPersonalRecords,
  lastPerformance,
  lighterLoad,
  defaultRestSec,
  parseRepRange,
  suggestNextLoad,
  swapCandidates,
  warmupSets,
  warmupRoutine,
  findExercise,
  isTimedHold,
  moveUp,
  equipmentKind,
} from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import ExerciseVideoModal from './exercise-video-modal';
import ExercisePicker from './exercise-picker';
import WorkoutRecap from './workout-recap';
import WarmupPlayer from './warmup-player';
import TextField from './ui/text-field';
import PressableScale from '@/components/ui/pressable-scale';

/** One tap on the rest banner: a quarter of a minute more, or less. */
const REST_STEP = 15;
/** Warm-up sets are light: a short breather between them is plenty. */
const WARMUP_REST = 45;
const SET_KINDS: { kind: SetKind; label: string }[] = [
  { kind: 'warmup', label: 'Warm-up' },
  { kind: 'working', label: 'Working' },
  { kind: 'drop', label: 'Drop set' },
];

const workingCount = (sets: SetEntry[]) => sets.filter((s) => !s.kind).length;

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function GuidedWorkoutPlayer({
  workout,
  unit,
  light = false,
  onFinish,
  onCancel,
}: {
  /** Taken easier on purpose: suggests about 10% under last time. */
  light?: boolean;
  workout: ScheduledWorkout;
  unit: UnitSystem;
  onFinish: (
    durationMin: number,
    exerciseLogs: ExerciseLogEntry[],
    caloriesBurned: number | undefined,
    notes: string | undefined,
    cardio: CardioEntry[],
    feel?: Feel
  ) => void;
  onCancel: () => void;
}) {
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [setsByExercise, setSetsByExercise] = useState<Record<string, SetEntry[]>>({});
  const [restSeconds, setRestSeconds] = useState<number | null>(null);
  const [restDuration, setRestDuration] = useState(90);
  const [resting, setResting] = useState(false);
  const [running, setRunning] = useState(true);
  const [showFinish, setShowFinish] = useState(false);

  const startedAtRef = useRef(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);

  const [draftWeight, setDraftWeight] = useState('');
  const [draftReps, setDraftReps] = useState('');
  // Cardio exercises are logged as time and distance, not sets — one entry per exercise.
  const [cardioByExercise, setCardioByExercise] = useState<Record<string, CardioEntry>>({});
  const [draftMinutes, setDraftMinutes] = useState('');
  const [draftDistance, setDraftDistance] = useState('');
  const [showVideo, setShowVideo] = useState(false);

  // The session's own copy, so an exercise can be swapped for today without touching the plan.
  const [exercises, setExercises] = useState<Exercise[]>(workout.exercises);
  const [swapping, setSwapping] = useState(false);
  // The warm-up is offered until the first set is logged, and gone once done.
  const routine = useMemo(() => warmupRoutine(exercises), [exercises]);
  const [warmingUp, setWarmingUp] = useState(false);
  const [warmedUp, setWarmedUp] = useState(false);
  // Supersets: each exercise of a pair points at the other, and the pair sits side by side.
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [pairing, setPairing] = useState<'list' | 'library' | null>(null);
  const [setKindDraft, setSetKindDraft] = useState<SetKind>('working');
  /** What the current rest is after, and how long it was set for (for the bar). */
  const [restAfter, setRestAfter] = useState<'set' | 'warmup'>('set');
  const [restTotal, setRestTotal] = useState(90);
  const exercise = exercises[exerciseIndex];
  const partnerId = pairs[exercise.id];
  const partnerIndex = partnerId ? exercises.findIndex((e) => e.id === partnerId) : -1;
  const partner = partnerIndex >= 0 ? exercises[partnerIndex] : undefined;
  /** First of a superset pair: "next" goes past both. */
  const pairFirst = partnerIndex === exerciseIndex + 1;
  const afterIndex = pairFirst ? exerciseIndex + 2 : exerciseIndex + 1;
  const isLast = afterIndex >= exercises.length;

  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const deload = useAppStore((s) => s.deloads.find((d) => d.exerciseId === exercise.id));
  const startDeload = useAppStore((s) => s.startDeload);
  const suggestion = useMemo(() => {
    const previous = lastPerformance(workoutLogs, exercise.id);
    const next = previous ? suggestNextLoad(previous, exercise, workoutLogs, deload) : null;
    return next && light ? lighterLoad(next, exercise.equipment) : next;
  }, [workoutLogs, exercise, deload, light]);

  // Calisthenics moves up a variation instead of adding weight: diamond push-ups once 20 push-ups
  // on every set are owned. Holds (L-sit, handstand) are logged in seconds, in the reps field.
  const previousSets = useMemo(() => lastPerformance(workoutLogs, exercise.id)?.log.sets ?? [], [workoutLogs, exercise.id]);
  const step = useMemo(() => moveUp(exercise, previousSets), [exercise, previousSets]);
  const stepTo = step ? findExercise(step.nextId) : undefined;
  const timed = isTimedHold(exercise);
  const bodyweight = equipmentKind(exercise.equipment) === 'bodyweight';

  const warmups = useMemo(
    () => (suggestion && suggestion.weightKg > 0 ? warmupSets(exercise, suggestion.weightKg) : []),
    [suggestion, exercise],
  );

  // Where the player has been saying "if it stalls again, try dropping 10%", it can now just do it.
  const offerDeload =
    suggestion?.action === 'add_reps' && suggestion.sessionsAtWeight >= 3
      ? deloadWeight(suggestion.previous.weightKg, exercise.equipment)
      : null;

  function deloadNow(deloadKg: number) {
    if (!suggestion) return;
    startDeload({ exerciseId: exercise.id, stalledKg: suggestion.previous.weightKg, deloadKg });
    // The prefill only runs when the exercise changes, so a plan made mid-screen fills the fields
    // itself — otherwise the button would change the advice but leave the old numbers in the boxes.
    setDraftWeight(String(fmt(deloadKg)));
    const range = parseRepRange(exercise.reps);
    if (range) setDraftReps(String(range.max));
  }

  /** Weights are stored in kg; the player shows whatever unit the user picked. */
  const fmt = (kg: number) => Math.round(displayWeight(kg, unit) * 10) / 10;

  const setsForExercise = setsByExercise[exercise.id] ?? [];
  const plannedSets = exercise.sets ?? 0;
  const doneWorking = workingCount(setsForExercise);
  const upNext =
    doneWorking < plannedSets
      ? `Up next: set ${doneWorking + 1} of ${plannedSets} · ${exercise.name}`
      : isLast
        ? 'All sets done — finish when you’re ready'
        : `Up next: ${exercises[afterIndex].name}`;
  const warmupsDone = setsForExercise.filter((x) => x.kind === 'warmup').length;
  const isCardio = exercise.category === 'cardio';
  const cardioLogged = cardioByExercise[exercise.id];
  const lastCardio = useMemo(() => {
    if (!isCardio) return null;
    const activity = activityForExercise(exercise.id);
    const recent = [...workoutLogs].sort((a, b) => b.date.localeCompare(a.date));
    for (const w of recent) {
      const c = w.cardio?.find((x) => x.activity === activity);
      if (c) return c;
    }
    return null;
  }, [isCardio, exercise.id, workoutLogs]);

  function logCardio() {
    const durationMin = Number(draftMinutes) || 0;
    if (durationMin <= 0) return;
    const km = draftDistance === '' ? undefined : toKmFromDisplay(Number(draftDistance) || 0, unit) || undefined;
    setCardioByExercise((prev) => ({ ...prev, [exercise.id]: { activity: activityForExercise(exercise.id), durationMin, distanceKm: km } }));
  }

  // Telling someone to try 72.5kg for 6 and then handing them an empty box is most of the work
  // with none of the payoff. The fields start on the suggestion, so accepting it is one tap on
  // the log button and changing it is the same typing it always was.
  //
  // Only for the first set of an exercise: once they've logged one, logSet carries their actual
  // numbers forward instead, because set two is nearly always the same weight as set one rather
  // than whatever was suggested before the session started.
  useEffect(() => {
    // Coming back to an exercise part-way through — a superset swapping back, or Prev — picks up
    // its own last set, not whatever the other exercise left in the boxes.
    const last = setsForExercise.filter((x) => x.kind !== 'warmup').at(-1);
    if (last) {
      setDraftWeight(last.weightKg > 0 ? String(fmt(last.weightKg)) : '');
      setDraftReps(String(last.reps));
      return;
    }
    if (setsForExercise.length > 0) return;
    if (!suggestion) {
      setDraftWeight('');
      setDraftReps('');
      return;
    }
    setDraftWeight(suggestion.weightKg > 0 ? String(fmt(suggestion.weightKg)) : '');
    setDraftReps(String(suggestion.targetReps));
    // Keyed on the exercise, not on `suggestion`: re-running whenever the memo re-computes would
    // overwrite whatever the user had started typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.id]);

  // Each exercise rests for its own planned time — two minutes after squats, one after curls —
  // rather than whatever the last exercise used. Time added or taken off on the rest screen holds
  // for the rest of this exercise's sets (someone who needed longer after set 2 will after set 3),
  // and the next exercise starts again from its own plan.
  const plannedRest = exercise.restSec ?? defaultRestSec(exercise);
  useEffect(() => {
    setRestDuration(plannedRest);
    setSetKindDraft('working');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.id]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsedSec(Math.round((Date.now() - startedAtRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!resting || restSeconds === null || !running) return;
    if (restSeconds <= 0) {
      setResting(false);
      return;
    }
    const id = setTimeout(() => setRestSeconds((s) => (s !== null ? s - 1 : s)), 1000);
    return () => clearTimeout(id);
  }, [resting, restSeconds, running]);

  // Same muscles, same kind of work; nothing already in today's session (two entries with one id
  // would share their logged sets).
  const alternatives = useMemo(() => {
    const notInSession = (c: Exercise) => !exercises.some((e) => e.id === c.id);
    const { close, other } = swapCandidates(exercise, EXERCISE_LIBRARY);
    return { close: close.filter(notInSession), other: other.filter(notInSession) };
  }, [exercise, exercises]);
  const hasAlternatives = alternatives.close.length + alternatives.other.length > 0;

  /**
   * Put another exercise in this slot — for today, or in the plan too.
   *
   * The gym being out of a bench used to mean skipping the exercise or abandoning the plan. The
   * slot keeps the plan's set count, but takes the new exercise's own rep range: 8–12 on a cable
   * fly isn't 6–10 on a barbell press. The next-load suggestion then comes from the new
   * exercise's own history, since the prefill re-runs on the exercise changing.
   */
  function applySwap(alt: Exercise, inPlan: boolean) {
    const original = exercise;
    const replacement: Exercise = { ...alt, sets: original.sets ?? alt.sets, restSec: original.restSec };
    setExercises((prev) => prev.map((e, i) => (i === exerciseIndex ? replacement : e)));
    if (inPlan) {
      const { scheduledWorkouts, setScheduledWorkouts } = useAppStore.getState();
      setScheduledWorkouts(
        scheduledWorkouts.map((w) =>
          w.id === workout.id ? { ...w, exercises: w.exercises.map((e) => (e.id === original.id ? replacement : e)) } : w
        )
      );
    }
    setSwapping(false);
  }

  function logSet() {
    if (draftWeight === '' && draftReps === '') return;
    const weightKg = draftWeight === '' ? 0 : toKgFromDisplay(Number(draftWeight), unit);
    const reps = draftReps === '' ? 0 : Number(draftReps);
    // The drafts are deliberately left alone rather than cleared: the next set is nearly always
    // the same weight, so emptying the fields would just ask them to retype what they entered
    // twenty seconds ago.
    record(setKindDraft === 'working' ? { weightKg, reps } : { weightKg, reps, kind: setKindDraft });
  }

  function startRest(seconds: number, after: 'set' | 'warmup') {
    setRestAfter(after);
    setRestTotal(seconds);
    setRestSeconds(seconds);
    setResting(true);
  }

  /**
   * Log a set and decide what comes next. A warm-up set gets a short breather. In a superset the
   * first exercise goes straight on to the second with no rest, and the second rests and then goes
   * back to the first — until the first has all its sets.
   */
  function record(entry: SetEntry) {
    setSetsByExercise((prev) => ({ ...prev, [exercise.id]: [...(prev[exercise.id] ?? []), entry] }));
    if (entry.kind === 'warmup') return startRest(Math.min(WARMUP_REST, restDuration), 'warmup');
    if (partner) {
      if (pairFirst) {
        setResting(false);
        setRestSeconds(null);
        setExerciseIndex(partnerIndex);
        return;
      }
      const firstDone = workingCount(setsByExercise[partner.id] ?? []);
      if (firstDone < (partner.sets ?? 0)) setExerciseIndex(partnerIndex);
      return startRest(partner.restSec ?? defaultRestSec(partner), 'set');
    }
    startRest(restDuration, 'set');
  }

  /** Straight from the rest into a drop set: lighter by about a fifth, same exercise. */
  function dropSetNow() {
    const last = setsForExercise.at(-1);
    setResting(false);
    setRestSeconds(null);
    setSetKindDraft('drop');
    if (last && last.weightKg > 0) setDraftWeight(String(fmt(Math.round((last.weightKg * 0.8) / 2.5) * 2.5)));
  }

  /** Pair this exercise with another: it moves to sit right after this one. */
  function supersetWith(other: Exercise) {
    setExercises((prev) => {
      const rest = prev.filter((e, i) => i !== exerciseIndex && e.id !== other.id);
      const at = rest.findIndex((_, i) => i >= exerciseIndex);
      const insertAt = at === -1 ? rest.length : exerciseIndex;
      rest.splice(insertAt, 0, exercise, other.sets ? other : { ...other, sets: exercise.sets ?? 3 });
      return rest;
    });
    setPairs((p) => ({ ...p, [exercise.id]: other.id, [other.id]: exercise.id }));
    setPairing(null);
  }
  function unpair() {
    setPairs((p) => {
      const { [exercise.id]: _a, [partnerId]: _b, ...rest } = p;
      return rest;
    });
  }

  /** Add (or with a negative step, take off) rest — on the clock now and for the next sets. */
  function adjustRest(delta: number) {
    setRestSeconds((left) => Math.max(0, (left ?? 0) + delta));
    setRestTotal((t) => Math.max(REST_STEP, t + delta));
    if (restAfter === 'set') setRestDuration((d) => Math.max(REST_STEP, d + delta));
  }

  /** Warm-up done: the workout's clock starts now, not when the warm-up did. */
  function finishWarmup() {
    setWarmingUp(false);
    setWarmedUp(true);
    startedAtRef.current = Date.now();
    setElapsedSec(0);
  }
  const nothingLogged = Object.keys(setsByExercise).length === 0 && Object.keys(cardioByExercise).length === 0;
  const offerWarmup = routine !== null && !warmedUp && exerciseIndex === 0 && nothingLogged;

  function goNext() {
    setResting(false);
    setRestSeconds(null);
    if (isLast) {
      setRunning(false);
      setShowFinish(true);
    } else {
      setExerciseIndex(Math.min(exercises.length - 1, afterIndex));
    }
  }

  function goPrev() {
    setResting(false);
    setRestSeconds(null);
    setExerciseIndex((i) => Math.max(0, i - 1));
  }

  if (showFinish) {
    const exerciseLogs: ExerciseLogEntry[] = exercises
      .filter((ex) => (setsByExercise[ex.id] ?? []).length > 0)
      .map((ex) => ({ exerciseId: ex.id, exerciseName: ex.name, sets: setsByExercise[ex.id], ...(pairs[ex.id] ? { supersetWith: pairs[ex.id] } : {}) }));
    const cardio = exercises.map((e) => cardioByExercise[e.id]).filter((c): c is CardioEntry => c !== undefined);
    const distanceKm = cardio.reduce((s, c) => s + (c.distanceKm ?? 0), 0);
    return (
      <WorkoutRecap
        light={light}
        exerciseLogs={exerciseLogs}
        durationMin={Math.max(1, Math.round(elapsedSec / 60))}
        setsByExercise={setsByExercise}
        exercises={exercises}
        workout={workout}
        distanceLabel={distanceKm > 0 ? formatDistance(distanceKm, unit) : null}
        records={[...findPersonalRecords(exerciseLogs, workoutLogs, unit), ...cardioRecords(cardio, workoutLogs, unit)]}
        onSave={(caloriesBurned, notes, feel) => {
          onFinish(Math.max(1, Math.round(elapsedSec / 60)), exerciseLogs, caloriesBurned, notes, cardio, feel);
        }}
        onBack={() => setShowFinish(false)}
      />
    );
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <View className="flex-1" style={{ backgroundColor: colors.stage }}>
        <View className="flex-row items-center justify-between px-4 py-4">
          <PressableScale accessibilityLabel="Exit workout" accessibilityRole="button" onPress={onCancel} className="p-2 -ml-2">
            <X size={20} color="white" />
          </PressableScale>
          <Text className="text-sm font-medium text-white/70">
            {light ? 'Lighter session · ' : 'Exercise '}{exerciseIndex + 1} / {exercises.length}
          </Text>
          <Text className="text-sm font-medium text-white/70">{formatClock(elapsedSec)}</Text>
        </View>

        <View className="px-4 mb-2">
          <View className="h-1 rounded-full overflow-hidden bg-white/10">
            <View
              className="h-full"
              style={{ backgroundColor: colors.brandPrimary, width: `${((exerciseIndex + 1) / exercises.length) * 100}%` }}
            />
          </View>
        </View>

        <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 16 }} keyboardShouldPersistTaps="handled">
            <View className="items-center w-full">
              {offerWarmup && (
                <PressableScale accessibilityRole="button" accessibilityLabel={`Warm up first, about ${routine.minutes} min`} onPress={() => setWarmingUp(true)}
                  className="w-full flex-row items-center gap-3 p-3 rounded-2xl mb-8" style={{ backgroundColor: tint(0.12), maxWidth: 420 }}>
                  <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.2) }}>
                    <Flame size={18} color={colors.brandPrimary} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-semibold text-white">Dynamic warm-up · ~{routine.minutes} min</Text>
                    <Text className="text-xs text-white/60">{routine.reason}</Text>
                  </View>
                  <ChevronRight size={16} color="rgba(255,255,255,0.5)" />
                </PressableScale>
              )}
              {warmingUp && routine && <WarmupPlayer routine={routine} onDone={finishWarmup} onClose={() => setWarmingUp(false)} />}
              {exercise.equipment !== 'None' && (
                <Text className="text-xs uppercase tracking-wide text-white/50 mb-2">{exercise.equipment}</Text>
              )}
              <Text className="text-3xl font-bold text-white mb-3 text-center">{exercise.name}</Text>
              <Text className="text-white/60 mb-6 text-center">
                {exercise.sets && exercise.reps ? `${exercise.sets} sets × ${exercise.reps}` : exercise.notes ?? 'Log your sets below'}
              </Text>
              <View className="flex-row items-center gap-5 mb-8">
                <PressableScale onPress={() => setShowVideo(true)} className="flex-row items-center gap-1.5">
                  <PlayCircle size={16} color={colors.brandPrimary} />
                  <Text className="text-sm" style={{ color: colors.brandPrimary }}>
                    How to do it
                  </Text>
                </PressableScale>
                {/* Only before the first set: swapping half-way through would split one
                    exercise's sets across two. */}
                {setsForExercise.length === 0 && !cardioLogged && hasAlternatives && (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Swap ${exercise.name}`}
                    onPress={() => setSwapping(true)}
                    className="flex-row items-center gap-1.5"
                  >
                    <Repeat size={15} color="rgba(255,255,255,0.7)" />
                    <Text className="text-sm text-white/70">Swap exercise</Text>
                  </PressableScale>
                )}
                {!partner && !isCardio && (
                  <PressableScale accessibilityRole="button" accessibilityLabel={`Superset ${exercise.name}`} onPress={() => setPairing('list')} className="flex-row items-center gap-1.5">
                    <Link2 size={15} color="rgba(255,255,255,0.7)" />
                    <Text className="text-sm text-white/70">Superset</Text>
                  </PressableScale>
                )}
              </View>
              {swapping && (
                <ExercisePicker
                  title={`Swap ${exercise.name}`}
                  like={exercise}
                  exclude={exercises.map((e) => e.id)}
                  actions={[
                    { key: 'today', label: 'Just today' },
                    { key: 'plan', label: 'In my plan too' },
                  ]}
                  onClose={() => setSwapping(false)}
                  onPick={(alt, action) => applySwap(alt, action === 'plan')}
                />
              )}
              {showVideo && <ExerciseVideoModal exercise={exercise} onClose={() => setShowVideo(false)} />}

              {partner && (
                <View className="flex-row items-center gap-2 px-3 py-2 rounded-full mb-6" style={{ backgroundColor: tint(0.12) }} accessibilityLabel={`Superset with ${partner.name}`}>
                  <Link2 size={14} color={colors.brandPrimary} />
                  <Text className="text-xs text-white">
                    Superset {pairFirst ? '1 of 2' : '2 of 2'} · {pairFirst ? `then ${partner.name}, no rest` : `with ${partner.name}, then rest`}
                  </Text>
                  <PressableScale accessibilityRole="button" accessibilityLabel="Undo superset" onPress={unpair} className="ml-1">
                    <Unlink size={14} color="rgba(255,255,255,0.6)" />
                  </PressableScale>
                </View>
              )}
              {pairing === 'list' && (
                <Modal visible transparent animationType="fade" onRequestClose={() => setPairing(null)}>
                  <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
                    <View className="rounded-t-3xl p-5 pb-10 gap-2" style={{ backgroundColor: colors.surfaceSolid }}>
                      <Text className="text-lg font-bold" style={{ color: colors.textPrimary }}>Superset {exercise.name} with…</Text>
                      <Text className="text-xs mb-2" style={{ color: colors.textMuted }}>
                        Back to back with no rest between, then rest after the pair. Opposing muscles (chest and back, biceps and triceps) pair best.
                      </Text>
                      {exercises
                        .filter((e) => e.id !== exercise.id && e.category !== 'cardio' && !pairs[e.id] && (setsByExercise[e.id] ?? []).length === 0)
                        .map((e) => (
                          <PressableScale key={e.id} accessibilityRole="button" accessibilityLabel={`Pair with ${e.name}`} onPress={() => supersetWith(e)}
                            className="flex-row items-center justify-between px-4 py-3 rounded-2xl" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
                            <Text className="text-sm" style={{ color: colors.textPrimary }}>{e.name}</Text>
                            <Text className="text-xs" style={{ color: colors.textMuted }}>in this workout</Text>
                          </PressableScale>
                        ))}
                      <PressableScale accessibilityRole="button" onPress={() => setPairing('library')} className="px-4 py-3 rounded-2xl border" style={{ borderColor: colors.gridline }}>
                        <Text className="text-sm font-medium" style={{ color: colors.brandPrimary }}>Choose from the library…</Text>
                      </PressableScale>
                      <PressableScale accessibilityRole="button" onPress={() => setPairing(null)} className="items-center py-3">
                        <Text className="text-sm" style={{ color: colors.textMuted }}>Cancel</Text>
                      </PressableScale>
                    </View>
                  </View>
                </Modal>
              )}
              {pairing === 'library' && (
                <ExercisePicker
                  title={`Superset ${exercise.name} with`}
                  like={exercise}
                  exclude={exercises.map((e) => e.id)}
                  actions={[{ key: 'pair', label: 'Superset with this' }]}
                  onClose={() => setPairing(null)}
                  onPick={(e) => supersetWith(e)}
                />
              )}

              {isCardio ? (
                cardioLogged ? (
                  <View className="flex-row items-center gap-1.5 bg-white/10 rounded-full px-4 py-2" accessibilityLabel="Cardio logged">
                    <Check size={14} color={colors.brandPrimary} />
                    <Text className="text-sm text-white">
                      {cardioLogged.durationMin} min
                      {cardioLogged.distanceKm ? ` · ${formatDistance(cardioLogged.distanceKm, unit)}` : ''}
                      {formatPace(cardioLogged, unit) ? ` · ${formatPace(cardioLogged, unit)}` : ''}
                    </Text>
                  </View>
                ) : (
                  <View className="items-center w-full">
                    {lastCardio && (
                      <Text className="text-xs text-white/50 mb-3">
                        Last time: {lastCardio.durationMin} min
                        {lastCardio.distanceKm ? ` · ${formatDistance(lastCardio.distanceKm, unit)}` : ''}
                        {formatPace(lastCardio, unit) ? ` · ${formatPace(lastCardio, unit)}` : ''}
                      </Text>
                    )}
                    <View className="flex-row items-center gap-2">
                      <TextField
                        className="w-24 text-center"
                        maxFontSizeMultiplier={1.3}
                        keyboardType="numeric"
                        placeholder="min"
                        accessibilityLabel="Minutes"
                        value={draftMinutes}
                        onChangeText={setDraftMinutes}
                        style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                      />
                      <TextField
                        className="w-24 text-center"
                        maxFontSizeMultiplier={1.3}
                        keyboardType="decimal-pad"
                        placeholder={distanceUnitLabel(unit)}
                        accessibilityLabel={`Distance in ${distanceUnitLabel(unit)}`}
                        value={draftDistance}
                        onChangeText={setDraftDistance}
                        style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                      />
                      <PressableScale accessibilityLabel="Log cardio" accessibilityRole="button" hapticStyle="success" onPress={logCardio} className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
                        <Check size={20} color="white" />
                      </PressableScale>
                    </View>
                  </View>
                )
              ) : (
              <>
              {/* What's done and what's left: logged sets, then a slot for each planned set to go. */}
              {(setsForExercise.length > 0 || plannedSets > 0) && (
                <View className="flex-row flex-wrap justify-center gap-2 mb-6" accessibilityLabel={`${doneWorking} of ${plannedSets} working sets done`}>
                  {(() => {
                    let n = 0;
                    return setsForExercise.map((x, i) => {
                      const tag = x.kind === 'warmup' ? 'W' : x.kind === 'drop' ? 'D' : String(++n);
                      return (
                        <View key={i} className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
                          style={{ backgroundColor: x.kind === 'warmup' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)' }}
                          accessibilityLabel={`${x.kind === 'warmup' ? 'Warm-up set' : x.kind === 'drop' ? 'Drop set' : `Set ${n}`}`}>
                          <Text className="text-[10px] font-bold" style={{ color: x.kind === 'drop' ? colors.statusWarning : x.kind === 'warmup' ? 'rgba(255,255,255,0.45)' : colors.brandPrimary }}>{tag}</Text>
                          <Text className="text-xs" style={{ color: x.kind === 'warmup' ? 'rgba(255,255,255,0.6)' : 'white' }}>
                            {timed
                              ? `${x.reps} s`
                              : x.weightKg > 0
                                ? `${Math.round(displayWeight(x.weightKg, unit) * 10) / 10} ${weightUnitLabel(unit)} × ${x.reps}`
                                : `${x.reps} reps`}
                          </Text>
                        </View>
                      );
                    });
                  })()}
                  {Array.from({ length: Math.max(0, plannedSets - doneWorking) }, (_, i) => (
                    <View key={`todo${i}`} className="rounded-full px-3 py-1.5 border border-dashed border-white/20">
                      <Text className="text-xs text-white/40">Set {doneWorking + i + 1}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* The one question anyone has walking up to a bar. Every set, rep and kilo needed
                  to answer it was already being logged and only ever fed a chart. */}
              {stepTo && step && !light && setsForExercise.length === 0 && (
                <View className="items-center mb-5 px-4" accessibilityLabel={`Ready to move up to ${stepTo.name}`}>
                  <Text className="text-xs text-white/50 mb-1">You hit {step.earned} last time</Text>
                  <Text className="text-sm font-semibold mb-2" style={{ color: colors.brandPrimary }}>
                    Ready for the next progression
                  </Text>
                  <PressableScale
                    hapticStyle="success"
                    accessibilityRole="button"
                    onPress={() => applySwap(stepTo, true)}
                    className="px-4 py-2 rounded-full"
                    style={{ backgroundColor: tint(0.18), borderWidth: 1, borderColor: tint(0.5) }}
                  >
                    <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
                      Move up to {stepTo.name}
                    </Text>
                  </PressableScale>
                  <Text className="text-[11px] text-white/40 mt-1.5 text-center">Swaps it in your plan too. Not today? Just log as usual.</Text>
                </View>
              )}
              {timed && !stepTo && previousSets.length > 0 && setsForExercise.length === 0 && (
                <View className="items-center mb-5 px-4">
                  <Text className="text-xs text-white/50">Last time: {previousSets.map((x) => `${x.reps} s`).join(', ')}</Text>
                </View>
              )}

              {suggestion && (!stepTo || light) && setsForExercise.length === 0 && (
                <View className="items-center mb-5 px-4">
                  <Text className="text-xs text-white/50 mb-1">
                    Last time:{' '}
                    {suggestion.previous.weightKg > 0
                      ? `${fmt(suggestion.previous.weightKg)} ${weightUnitLabel(unit)} × ${suggestion.previous.reps.join(', ')}`
                      : `${suggestion.previous.reps.join(', ')} reps`}
                  </Text>
                  <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
                    {suggestion.action === 'increase_weight'
                      ? `Try ${fmt(suggestion.weightKg)} ${weightUnitLabel(unit)} × ${suggestion.targetReps}`
                      : suggestion.action === 'light'
                        ? suggestion.weightKg > 0
                          ? `Lighter today: ${fmt(suggestion.weightKg)} ${weightUnitLabel(unit)} × ${suggestion.targetReps}`
                          : `Easy today: ${suggestion.targetReps} reps, no more`
                      : suggestion.action === 'deload'
                        ? `Deload: ${fmt(suggestion.weightKg)} ${weightUnitLabel(unit)} × ${suggestion.targetReps}`
                        : suggestion.action === 'add_reps'
                          ? suggestion.weightKg > 0
                            ? `Aim for ${suggestion.targetReps} reps at ${fmt(suggestion.weightKg)} ${weightUnitLabel(unit)}`
                            : `Aim for ${suggestion.targetReps} reps`
                          : `Hold ${suggestion.targetReps} reps — add load when you can`}
                  </Text>
                  {suggestion.action === 'deload' && (
                    <Text className="text-xs text-white/40 mt-0.5 text-center">
                      A lighter session to break the plateau — hit every rep and the weight climbs back from here
                    </Text>
                  )}
                  {suggestion.action === 'increase_weight' && (
                    <Text className="text-xs text-white/40 mt-0.5">
                      You hit the top of the range on every set
                    </Text>
                  )}
                  {suggestion.action === 'add_reps' && suggestion.sessionsAtWeight >= 3 && (
                    <View className="items-center mt-1">
                      <Text className="text-xs text-white/40 text-center">
                        {suggestion.sessionsAtWeight} sessions at this weight
                        {offerDeload !== null ? ' — a lighter session often breaks it' : ''}
                      </Text>
                      {offerDeload !== null && (
                        <PressableScale
                          hapticStyle="selection"
                          accessibilityRole="button"
                          onPress={() => deloadNow(offerDeload)}
                          className="mt-2 px-3 py-1.5 rounded-full border"
                          style={{ borderColor: tint(0.5) }}
                        >
                          <Text className="text-xs font-medium" style={{ color: colors.brandPrimary }}>
                            Deload to {fmt(offerDeload)} {weightUnitLabel(unit)} instead
                          </Text>
                        </PressableScale>
                      )}
                    </View>
                  )}
                </View>
              )}

              {/* Lighter sets to work up to the first working set. Tap one when it's done: it's logged as a
                  warm-up, which counts towards nothing — not volume, records or next time's weight. */}
              {warmups.length > 0 && doneWorking === 0 && (
                <View className="items-center mb-5 px-4" accessibilityLabel={`Warm up: ${warmups.map((w) => `${fmt(w.weightKg)} ${weightUnitLabel(unit)} × ${w.reps}`).join(', ')}`}>
                  <Text className="text-[11px] uppercase tracking-wide text-white/40 mb-1.5">Warm-up sets · tap when done</Text>
                  <View className="flex-row flex-wrap justify-center gap-1.5">
                    {warmups.map((w, i) => {
                      const done = i < warmupsDone;
                      return (
                        <PressableScale key={i} hapticStyle="selection" accessibilityRole="button" disabled={done}
                          accessibilityLabel={`Log warm-up set ${fmt(w.weightKg)} ${weightUnitLabel(unit)} × ${w.reps}`}
                          onPress={() => record({ weightKg: w.weightKg, reps: w.reps, kind: 'warmup' })}
                          className="flex-row items-center gap-1 rounded-full px-2.5 py-1 border"
                          style={{ borderColor: done ? tint(0.5) : 'rgba(255,255,255,0.15)', backgroundColor: done ? tint(0.12) : 'transparent' }}>
                          {done && <Check size={11} color={colors.brandPrimary} />}
                          <Text className="text-xs" style={{ color: done ? colors.brandPrimary : 'rgba(255,255,255,0.7)' }}>
                            {fmt(w.weightKg)} {weightUnitLabel(unit)} × {w.reps}
                          </Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* What the next set is: most are working sets; a warm-up or a drop set is one tap. */}
              {!timed && (
                <View className="flex-row gap-1.5 mb-3" accessibilityRole="radiogroup" accessibilityLabel="Set type">
                  {SET_KINDS.map(({ kind, label }) => {
                    const on = setKindDraft === kind;
                    return (
                      <PressableScale key={kind} hapticStyle="selection" accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${label} set type`}
                        onPress={() => setSetKindDraft(kind)} className="px-3 py-1.5 rounded-full border"
                        style={{ borderColor: on ? colors.brandPrimary : 'rgba(255,255,255,0.15)', backgroundColor: on ? tint(0.16) : 'transparent' }}>
                        <Text className="text-xs font-medium" style={{ color: on ? colors.brandPrimary : 'rgba(255,255,255,0.6)' }}>{label}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              <View className="flex-row items-center gap-2">
                <TextField
                  className="w-24 text-center"
                  maxFontSizeMultiplier={1.3}
                  keyboardType="numeric"
                  // Bodyweight work: the box is for added weight (a vest, a belt), so it reads "+kg".
                  placeholder={bodyweight ? `+${weightUnitLabel(unit)}` : weightUnitLabel(unit)}
                  accessibilityLabel={bodyweight ? 'Added weight' : undefined}
                  value={draftWeight}
                  onChangeText={setDraftWeight}
                  style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                />
                <Text className="text-white/40 text-sm">×</Text>
                <TextField
                  className="w-24 text-center"
                  maxFontSizeMultiplier={1.3}
                  keyboardType="numeric"
                  placeholder={timed ? 'sec' : 'reps'}
                  accessibilityLabel={timed ? 'Seconds held' : undefined}
                  value={draftReps}
                  onChangeText={setDraftReps}
                  style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                />
                <PressableScale accessibilityLabel="Log set" accessibilityRole="button" hapticStyle="success" onPress={logSet} className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
                  <Plus size={20} color="white" />
                </PressableScale>
              </View>
              </>
              )}
            </View>
        </ScrollView>

        {/* Rest sits underneath, so the sets done and still to do stay in view. */}
        {resting && (
          <View className="mx-4 rounded-3xl p-4 gap-3" style={{ backgroundColor: colors.surfaceSolid, borderWidth: 1, borderColor: tint(0.3) }} accessibilityLabel="Rest">
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-[11px] uppercase tracking-wide" style={{ color: colors.textMuted }}>Rest</Text>
                <Text accessibilityLabel={`Rest left: ${formatClock(restSeconds ?? 0)}`} className="text-4xl font-bold" style={{ color: colors.textPrimary, fontVariant: ['tabular-nums'] }}>
                  {formatClock(restSeconds ?? 0)}
                </Text>
              </View>
              <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`${REST_STEP} seconds less rest`} onPress={() => adjustRest(-REST_STEP)}
                className="px-3 py-2 rounded-full border" style={{ borderColor: colors.gridline }}>
                <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>−{REST_STEP}s</Text>
              </PressableScale>
              <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`${REST_STEP} seconds more rest`} onPress={() => adjustRest(REST_STEP)}
                className="px-3 py-2 rounded-full" style={{ backgroundColor: tint(0.2) }}>
                <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>+{REST_STEP}s</Text>
              </PressableScale>
              <PressableScale accessibilityLabel={running ? 'Pause timer' : 'Resume timer'} accessibilityRole="button" onPress={() => setRunning((r) => !r)} className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
                {running ? <Pause size={18} color={colors.textPrimary} /> : <Play size={18} color={colors.textPrimary} />}
              </PressableScale>
              <PressableScale accessibilityLabel="Skip rest" accessibilityRole="button" onPress={() => setResting(false)} className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
                <SkipForward size={18} color="white" />
              </PressableScale>
            </View>
            <View className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
              <View className="h-full rounded-full" style={{ backgroundColor: colors.brandPrimary, width: `${Math.min(100, ((restSeconds ?? 0) / restTotal) * 100)}%` }} />
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text accessibilityLabel="Rest length" className="text-xs" style={{ color: colors.textMuted }}>
                  {restAfter === 'warmup'
                    ? 'Short rest after a warm-up set'
                    : restDuration === plannedRest
                      ? `${formatClock(plannedRest)} rest planned`
                      : `${formatClock(restDuration)} rest · ${restDuration > plannedRest ? '+' : '−'}${Math.abs(restDuration - plannedRest)}s on the planned ${formatClock(plannedRest)}`}
                </Text>
                <Text accessibilityLabel="Up next" className="text-sm font-medium" style={{ color: colors.textPrimary }} numberOfLines={2}>
                  {upNext}
                </Text>
              </View>
              {!partner && restAfter === 'set' && setsForExercise.at(-1) && !setsForExercise.at(-1)!.kind && setsForExercise.at(-1)!.weightKg > 0 && (
                <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Drop set now" onPress={dropSetNow}
                  className="flex-row items-center gap-1.5 px-3 py-2 rounded-full border" style={{ borderColor: colors.gridline }}>
                  <TrendingDown size={14} color={colors.textSecondary} />
                  <Text className="text-xs font-medium" style={{ color: colors.textSecondary }}>Drop set</Text>
                </PressableScale>
              )}
            </View>
          </View>
        )}

        <View className="flex-row items-center justify-between px-6 pt-4 pb-8 gap-3">
          <PressableScale
            onPress={goPrev}
            disabled={exerciseIndex === 0}
            className="flex-row items-center gap-1 px-4 py-3 rounded-full border border-white/20"
            style={{ opacity: exerciseIndex === 0 ? 0.3 : 1 }}
          >
            <ChevronLeft size={16} color="white" />
            <Text className="text-white text-sm font-medium">Prev</Text>
          </PressableScale>
          <PressableScale onPress={goNext} className="flex-1 flex-row items-center justify-center gap-1 px-4 py-3 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
            <Text className="text-white text-sm font-semibold">{isLast ? 'Finish Workout' : 'Next Exercise'}</Text>
            <ChevronRight size={16} color="white" />
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}
