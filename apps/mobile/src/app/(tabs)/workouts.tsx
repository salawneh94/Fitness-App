import { useMemo, useState } from 'react';
import { BookOpen, ChevronRight, Clock, Footprints, Minus, Pencil, Plus, Trash2, Trophy, X, Zap } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ambient from '@/components/ui/ambient';
import { useAppStore } from '@/store/useAppStore';
import type { Exercise, ExerciseLogEntry, ScheduledWorkout, UnitSystem, Weekday, WorkoutLogEntry } from '@fittrack/shared';
import { EXERCISE_LIBRARY, MUSCLE_LABELS, muscleShare, colors, computeRestDayInsight, displayWeight, formatDistance, formatPace, parseISODate, recordsForLog, toKgFromDisplay, todayISO, weightUnitLabel, tint } from '@fittrack/shared';
import Card from '@/components/ui/card';
import RestDayBanner from '@/components/rest-day-banner';
import WorkoutDaySheet from '@/components/workout-day-sheet';
import MuscleMap from '@/components/muscle-map';
import GuidedWorkoutPlayer from '@/components/guided-workout-player';
import ShortOnTime from '@/components/short-on-time';
import ReadinessCheck from '@/components/readiness-check';
import RecoveryCard from '@/components/recovery-card';
import { checkInForLog } from '@/lib/check-in';
import ExerciseLibrary from '@/components/exercise-library';
import { useTodaysWorkout } from '@/hooks/use-todays-workout';
import TextField from '@/components/ui/text-field';
import PressableScale from '@/components/ui/pressable-scale';
import EditWorkoutLogModal from '@/components/edit-workout-log-modal';
import LogCardioModal from '@/components/log-cardio-modal';
import UndoToast from '@/components/ui/undo-toast';
import DayChips from '@/components/ui/day-chips';

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function WorkoutsScreen() {
  const profile = useAppStore((s) => s.profile)!; // gated by root layout
  const scheduledWorkouts = useAppStore((s) => s.scheduledWorkouts);
  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const addWorkoutLog = useAppStore((s) => s.addWorkoutLog);
  const removeWorkoutLog = useAppStore((s) => s.removeWorkoutLog);
  const restoreWorkoutLog = useAppStore((s) => s.restoreWorkoutLog);
  const [undoLog, setUndoLog] = useState<WorkoutLogEntry | null>(null);
  const updateWorkoutLog = useAppStore((s) => s.updateWorkoutLog);

  const [activeDay, setActiveDay] = useState<Weekday | null>(null);
  const [editingLog, setEditingLog] = useState<WorkoutLogEntry | null>(null);
  const [loggingDay, setLoggingDay] = useState<ScheduledWorkout | null>(null);
  const [playingWorkout, setPlayingWorkout] = useState<ScheduledWorkout | null>(null);
  /** The session being played is the lighter version, from the readiness check. */
  const [playingLight, setPlayingLight] = useState(false);
  const play = (w: ScheduledWorkout, light = false) => {
    setPlayingLight(light);
    setPlayingWorkout(w);
  };
  const trainedToday = workoutLogs.some((w) => w.date === todayISO());
  const [loggingCardio, setLoggingCardio] = useState(false);
  const [browsing, setBrowsing] = useState(false);

  const workoutForDay = (day: Weekday) => scheduledWorkouts.find((w) => w.day === day);

  // Newest first by the date trained, not by insertion: after a sync pull the array is in whatever
  // order the server returned it, so "reverse" could put a month-old session on top.
  const recentLogs = useMemo(
    () =>
      [...workoutLogs]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 10)
        .map((log) => ({ log, records: recordsForLog(log, workoutLogs, profile.unitSystem) })),
    [workoutLogs, profile.unitSystem]
  );
  const restInsight = computeRestDayInsight(workoutLogs);

  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'short' });
  // The schedule's, or a missed session moved here, or the schedule's with one folded in.
  const todays = useTodaysWorkout();

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }} edges={['top']}>
      <Ambient />
      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingVertical: 16, gap: 24 }}>
        <View>
          <Text className="text-2xl font-bold" style={{ color: colors.textPrimary }}>
            Workout Tracker
          </Text>
          <Text className="text-sm" style={{ color: colors.textSecondary }}>
            Tap a day to change its exercises, sets, reps and rest.
          </Text>
        </View>

        {(() => {
          if (!todays) return null;
          const today = todays.workout;
          const sets = today.exercises.reduce((n, e) => n + (e.sets ?? 3), 0);
          return (
            <Card>
              <View className="flex-row items-start justify-between gap-3 mb-4">
                <View className="flex-1 min-w-0">
                  <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
                    Today
                  </Text>
                  <Text className="text-lg font-bold" style={{ color: colors.textPrimary }}>
                    {today.name}
                  </Text>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    {today.exercises.length} {today.exercises.length === 1 ? 'exercise' : 'exercises'} · {sets} {sets === 1 ? 'set' : 'sets'}
                  </Text>
                  {todays.note && (
                    <Text className="text-xs mt-1" style={{ color: colors.brandPrimary }}>
                      {todays.note}
                    </Text>
                  )}
                </View>
                <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={() => setActiveDay(today.day)} className="py-1">
                  <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>
                    Details
                  </Text>
                </PressableScale>
              </View>
              <MuscleMap items={today.exercises.map((e) => ({ exercise: e, sets: e.sets ?? 3 }))} label="Today trains" height={190} />
              {!trainedToday && <ReadinessCheck workout={today} onStartLight={(w) => play(w, true)} />}
              <PressableScale
                hapticStyle="success"
                accessibilityRole="button"
                onPress={() => play(today)}
                className="flex-row items-center justify-center gap-1.5 mt-4 py-3 rounded-full"
                style={{ backgroundColor: colors.brandPrimaryDark }}
              >
                <Zap size={15} color="white" />
                <Text className="text-white text-sm font-semibold">Start workout</Text>
              </PressableScale>
              <ShortOnTime workout={today} onStart={(w) => play(w)} />
            </Card>
          );
        })()}

        {restInsight.shouldRest && <RestDayBanner consecutiveDays={restInsight.consecutiveTrainedDays} />}

        <RecoveryCard />

        <PressableScale
          hapticStyle="selection"
          accessibilityRole="button"
          accessibilityLabel="Open exercise library"
          onPress={() => setBrowsing(true)}
          className="flex-row items-center gap-3 p-4 rounded-2xl border"
          style={{ borderColor: colors.gridline, backgroundColor: colors.chartSurface }}
        >
          <BookOpen size={20} color={colors.brandPrimary} />
          <View className="flex-1">
            <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
              Exercise library
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              {EXERCISE_LIBRARY.length} exercises by muscle and equipment, with demos
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </PressableScale>

        <PressableScale
          hapticStyle="selection"
          accessibilityRole="button"
          onPress={() => setLoggingCardio(true)}
          className="flex-row items-center gap-3 p-4 rounded-2xl border"
          style={{ borderColor: colors.gridline, backgroundColor: colors.chartSurface }}
        >
          <Footprints size={20} color={colors.brandPrimary} />
          <View className="flex-1">
            <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
              Log cardio
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Run, walk, ride, row or swim — with distance and pace
            </Text>
          </View>
          <Plus size={18} color={colors.textMuted} />
        </PressableScale>

        <View className="flex-row flex-wrap gap-2.5">
          {WEEKDAYS.map((day) => {
            const w = workoutForDay(day);
            const isToday = todayLabel === day;
            return (
              <PressableScale hapticStyle="selection"
                key={day}
                accessibilityRole="button"
                accessibilityLabel={`${day}: ${w ? w.name : 'Rest day'}`}
                onPress={() => setActiveDay(day)}
                className="rounded-2xl border p-3"
                style={{
                  width: '30%',
                  minHeight: 90,
                  backgroundColor: isToday ? tint(0.08) : colors.chartSurface,
                  borderColor: isToday ? colors.brandPrimary : colors.gridline,
                }}
              >
                <Text className="text-xs font-semibold" style={{ color: colors.textMuted }}>
                  {day}
                </Text>
                <Text
                  className="text-sm font-medium mt-1"
                  numberOfLines={2}
                  style={{ color: w ? colors.textPrimary : colors.textMuted }}
                >
                  {w ? w.name : 'Rest'}
                </Text>
                {w && (
                  <Text className="text-[11px] mt-1" numberOfLines={1} style={{ color: colors.textMuted }}>
                    {muscleShare(w.exercises.map((e) => ({ exercise: e, sets: e.sets ?? 3 })))
                      .slice(0, 2)
                      .map((m) => MUSCLE_LABELS[m.muscle])
                      .join(' · ') || `${w.exercises.length} exercises`}
                  </Text>
                )}
              </PressableScale>
            );
          })}
        </View>

        <Card title="Recent Activity">
          {workoutLogs.length === 0 ? (
            <Text className="text-sm" style={{ color: colors.textMuted }}>
              No workouts logged yet. Complete a session and log it to build your history.
            </Text>
          ) : (
            <View>
              {recentLogs.map(({ log, records }) => (
                <View
                  key={log.id}
                  className="flex-row items-center justify-between py-2.5 border-b"
                  style={{ borderColor: colors.gridline }}
                >
                  <View className="flex-1 min-w-0">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-sm font-medium shrink" numberOfLines={1} style={{ color: colors.textPrimary }}>
                        {log.workoutName}
                      </Text>
                      {records.length > 0 && (
                        <View
                          className="flex-row items-center gap-1 px-1.5 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(251,191,36,0.14)' }}
                          accessible
                          accessibilityLabel={`${records.length} personal ${records.length === 1 ? 'best' : 'bests'}: ${records.map((r) => `${r.exerciseName}, ${r.headline}`).join('; ')}`}
                        >
                          <Trophy size={11} color={colors.brandLime} />
                          <Text className="text-[10px] font-semibold" style={{ color: colors.brandLime }}>
                            {records.length === 1 ? 'PB' : `${records.length} PBs`}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View className="flex-row items-center gap-1 mt-0.5">
                      <Clock size={12} color={colors.textMuted} />
                      <Text className="text-xs" style={{ color: colors.textMuted }}>
                        {log.durationMin} min ·{' '}
                        {parseISODate(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        {log.caloriesBurned ? ` · ${log.caloriesBurned} kcal` : ''}
                        {log.cardio && log.cardio.length > 0
                          ? log.cardio
                              .map((c) => [c.distanceKm ? formatDistance(c.distanceKm, profile.unitSystem) : null, formatPace(c, profile.unitSystem)].filter(Boolean).join(' · '))
                              .filter(Boolean)
                              .map((t) => ` · ${t}`)
                              .join('')
                          : ''}
                        {log.exerciseLogs && log.exerciseLogs.length > 0
                          ? ` · ${(() => {
                              const n = log.exerciseLogs.reduce((s, e) => s + e.sets.length, 0);
                              return `${n} ${n === 1 ? 'set' : 'sets'} logged`;
                            })()}`
                          : ''}
                      </Text>
                    </View>
                  </View>
                  <PressableScale
                    accessibilityLabel={`Edit ${log.workoutName}`}
                    accessibilityRole="button"
                    onPress={() => setEditingLog(log)}
                    className="p-1.5"
                  >
                    <Pencil size={15} color={colors.textMuted} />
                  </PressableScale>
                  <PressableScale accessibilityLabel="Delete workout log" accessibilityRole="button" hapticStyle="warning" onPress={() => {
                      removeWorkoutLog(log.id);
                      setUndoLog(log);
                    }} className="p-1.5">
                    <Trash2 size={15} color={colors.textMuted} />
                  </PressableScale>
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>

      {editingLog && (
        <EditWorkoutLogModal
          log={editingLog}
          unit={profile.unitSystem}
          onSave={(patch) => updateWorkoutLog(editingLog.id, patch)}
          onClose={() => setEditingLog(null)}
        />
      )}

      {activeDay && (
        <WorkoutDaySheet
          day={activeDay}
          unit={profile.unitSystem}
          onClose={() => setActiveDay(null)}
          onLogDone={(w) => {
            setLoggingDay(w);
            setActiveDay(null);
          }}
          onStart={(w) => {
            play(w);
            setActiveDay(null);
          }}
        />
      )}

      {loggingDay && (
        <LogWorkoutModal
          workout={loggingDay}
          unit={profile.unitSystem}
          onClose={() => setLoggingDay(null)}
          onSave={(date, durationMin, caloriesBurned, notes, exerciseLogs) => {
            addWorkoutLog({ date, workoutName: loggingDay.name, durationMin, caloriesBurned, notes, exerciseLogs });
            setLoggingDay(null);
          }}
        />
      )}

      {loggingCardio && <LogCardioModal onClose={() => setLoggingCardio(false)} />}

      {undoLog && (
        <UndoToast
          key={undoLog.id}
          message={`Removed ${undoLog.workoutName}`}
          onUndo={() => restoreWorkoutLog(undoLog)}
          onDone={() => setUndoLog(null)}
        />
      )}

      {browsing && <ExerciseLibrary onClose={() => setBrowsing(false)} />}
      {playingWorkout && (
        <GuidedWorkoutPlayer
          workout={playingWorkout}
          light={playingLight}
          unit={profile.unitSystem}
          onCancel={() => setPlayingWorkout(null)}
          onFinish={(durationMin, exerciseLogs, caloriesBurned, notes, cardio, feel) => {
            addWorkoutLog({
              date: todayISO(),
              workoutName: playingWorkout.name,
              durationMin,
              caloriesBurned,
              notes,
              exerciseLogs,
              cardio: cardio.length > 0 ? cardio : undefined,
              feel,
              readiness: checkInForLog(playingLight),
            });
            setPlayingWorkout(null);
          }}
        />
      )}
    </SafeAreaView>
  );
}

function LogWorkoutModal({
  workout,
  unit,
  onClose,
  onSave,
}: {
  workout: ScheduledWorkout;
  unit: UnitSystem;
  onClose: () => void;
  onSave: (date: string, durationMin: number, caloriesBurned: number | undefined, notes: string | undefined, exerciseLogs: ExerciseLogEntry[]) => void;
}) {
  const [date, setDate] = useState(todayISO());
  const [durationMin, setDurationMin] = useState('45');
  const [caloriesBurned, setCaloriesBurned] = useState('');
  const [notes, setNotes] = useState('');
  const [setsByExercise, setSetsByExercise] = useState<Record<string, { weightKg: number; reps: number }[]>>({});

  function addSet(ex: Exercise) {
    setSetsByExercise((prev) => ({
      ...prev,
      [ex.id]: [...(prev[ex.id] ?? []), { weightKg: 0, reps: 0 }],
    }));
  }

  function updateSet(exId: string, idx: number, field: 'weightKg' | 'reps', value: number) {
    setSetsByExercise((prev) => {
      const sets = [...(prev[exId] ?? [])];
      sets[idx] = { ...sets[idx], [field]: value };
      return { ...prev, [exId]: sets };
    });
  }

  function removeSet(exId: string, idx: number) {
    setSetsByExercise((prev) => ({
      ...prev,
      [exId]: (prev[exId] ?? []).filter((_, i) => i !== idx),
    }));
  }

  function save() {
    const exerciseLogs: ExerciseLogEntry[] = workout.exercises
      .filter((ex) => (setsByExercise[ex.id] ?? []).length > 0)
      .map((ex) => ({
        exerciseId: ex.id,
        exerciseName: ex.name,
        sets: setsByExercise[ex.id].filter((s) => s.weightKg > 0 || s.reps > 0),
      }))
      .filter((e) => e.sets.length > 0);
    onSave(date, Number(durationMin) || 0, caloriesBurned === '' ? undefined : Number(caloriesBurned), notes || undefined, exerciseLogs);
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <ScrollView className="flex-1 p-5" contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="font-semibold" style={{ color: colors.textPrimary }}>
              Log: {workout.name}
            </Text>
            <PressableScale accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="p-1">
              <X size={18} color={colors.textPrimary} />
            </PressableScale>
          </View>

          <View className="mb-4">
            <DayChips value={date} onChange={setDate} />
          </View>

          <View className="flex-row gap-3 mb-4">
            <View className="flex-1">
              <Text className="text-sm font-medium mb-1.5" style={{ color: colors.textSecondary }}>
                Duration (min)
              </Text>
              <TextField keyboardType="numeric" value={durationMin} onChangeText={setDurationMin} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-medium mb-1.5" style={{ color: colors.textSecondary }}>
                Calories burned (optional)
              </Text>
              <TextField keyboardType="numeric" value={caloriesBurned} onChangeText={setCaloriesBurned} />
            </View>
          </View>

          <Text className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: colors.textMuted }}>
            Sets (optional — track weight × reps for progress charts)
          </Text>
          <View className="gap-3 mb-4">
            {workout.exercises.map((ex) => {
              const sets = setsByExercise[ex.id] ?? [];
              return (
                <View key={ex.id} className="rounded-xl border p-3" style={{ borderColor: colors.gridline }}>
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                      {ex.name}
                    </Text>
                    <PressableScale onPress={() => addSet(ex)} className="flex-row items-center gap-1">
                      <Plus size={13} color={colors.brandPrimary} />
                      <Text className="text-xs font-medium" style={{ color: colors.brandPrimary }}>
                        Add set
                      </Text>
                    </PressableScale>
                  </View>
                  {sets.length > 0 && (
                    <View className="gap-1.5">
                      {sets.map((s, idx) => (
                        <View key={idx} className="flex-row items-center gap-2">
                          <Text className="text-xs w-10" style={{ color: colors.textMuted }}>
                            Set {idx + 1}
                          </Text>
                          <TextField
                            className="w-16"
                            keyboardType="numeric"
                            placeholder={weightUnitLabel(unit)}
                            value={s.weightKg ? String(Math.round(displayWeight(s.weightKg, unit) * 10) / 10) : ''}
                            onChangeText={(v) => updateSet(ex.id, idx, 'weightKg', toKgFromDisplay(Number(v) || 0, unit))}
                          />
                          <Text className="text-xs" style={{ color: colors.textMuted }}>
                            {weightUnitLabel(unit)} ×
                          </Text>
                          <TextField
                            className="w-14"
                            keyboardType="numeric"
                            placeholder="reps"
                            value={s.reps ? String(s.reps) : ''}
                            onChangeText={(v) => updateSet(ex.id, idx, 'reps', Number(v) || 0)}
                          />
                          <Text className="text-xs" style={{ color: colors.textMuted }}>
                            reps
                          </Text>
                          <PressableScale accessibilityLabel="Remove set" accessibilityRole="button" hapticStyle="warning" onPress={() => removeSet(ex.id, idx)} className="ml-auto p-1">
                            <Minus size={14} color={colors.textMuted} />
                          </PressableScale>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <View className="mb-4">
            <Text className="text-sm font-medium mb-1.5" style={{ color: colors.textSecondary }}>
              Notes (optional)
            </Text>
            <TextField value={notes} onChangeText={setNotes} multiline numberOfLines={2} style={{ height: 64, textAlignVertical: 'top' }} />
          </View>

          <View className="flex-row gap-2">
            <PressableScale onPress={onClose} className="flex-1 py-2.5 rounded-lg border items-center" style={{ borderColor: colors.gridline }}>
              <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                Cancel
              </Text>
            </PressableScale>
            <PressableScale hapticStyle="success" onPress={save} className="flex-1 py-2.5 rounded-full items-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
              <Text className="text-white text-sm font-semibold">Save</Text>
            </PressableScale>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
