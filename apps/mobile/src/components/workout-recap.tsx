import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Share2, Sparkles, Trophy, Wind } from 'lucide-react-native';
import { Animated, Modal, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Exercise, ExerciseLogEntry, Feel, PersonalRecord, ScheduledWorkout, SetEntry } from '@fittrack/shared';
import {
  FEELS,
  MUSCLE_LABELS,
  colors,
  compareToLast,
  cooldownRoutine,
  countedSets,
  feelFactors,
  feelPattern,
  lifetimeMilestone,
  muscleShare,
  sessionVolume,
  tint,
  todayISO,
  volumeEquivalent,
} from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { useAdaptiveTargets } from '@/hooks/use-adaptive-targets';
import { shareView } from '@/lib/share-card';
import Confetti from './confetti';
import WarmupPlayer from './warmup-player';
import MuscleMap from './muscle-map';
import TextField from './ui/text-field';
import PressableScale from './ui/pressable-scale';

/** The emoji of the equivalent, popping in one after another: ten cows, one at a time. */
function EmojiRow({ emoji, count }: { emoji: string; count: number }) {
  const shown = Math.max(1, Math.min(10, Math.round(count)));
  const anims = useRef(Array.from({ length: shown }, () => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.stagger(90, anims.map((a) => Animated.spring(a, { toValue: 1, friction: 5, useNativeDriver: true }))).start();
  }, [anims]);
  return (
    <View className="flex-row flex-wrap justify-center gap-1" accessible={false}>
      {anims.map((a, i) => (
        <Animated.Text key={i} style={{ fontSize: 22, transform: [{ scale: a }], opacity: a }}>
          {emoji}
        </Animated.Text>
      ))}
    </View>
  );
}

const fmtKg = (kg: number) => `${kg.toLocaleString('en-US')} kg`;
const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/**
 * After the last set: what was done, made fun and made sense of. The total weight lifted and what
 * that's the weight of; any lifetime milestone; personal bests; the change since last time; the
 * body, worked. Then "how did it feel?" — and the likely reasons, from sleep, food, rest and
 * recovery — and a card to share.
 */
export default function WorkoutRecap({
  workout,
  exercises,
  exerciseLogs,
  setsByExercise,
  durationMin,
  records,
  distanceLabel,
  light,
  onSave,
  onBack,
}: {
  light: boolean;
  workout: ScheduledWorkout;
  exercises: Exercise[];
  exerciseLogs: ExerciseLogEntry[];
  setsByExercise: Record<string, SetEntry[]>;
  durationMin: number;
  records: PersonalRecord[];
  distanceLabel: string | null;
  onSave: (caloriesBurned: number | undefined, notes: string | undefined, feel: Feel | undefined) => void;
  onBack: () => void;
}) {
  const profile = useAppStore((s) => s.profile)!;
  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const sleep = useAppStore((s) => s.sleepHistory);
  const food = useAppStore((s) => s.foodEntries);
  const { targets } = useAdaptiveTargets(profile);
  const [caloriesBurned, setCaloriesBurned] = useState('');
  const [notes, setNotes] = useState('');
  const [feel, setFeel] = useState<Feel | undefined>();
  const [shareNote, setShareNote] = useState<string | null>(null);
  const card = useRef<View>(null);
  const cooldown = useMemo(() => cooldownRoutine(exercises.filter((e) => countedSets(setsByExercise[e.id] ?? []).length > 0 || e.category === 'cardio')), [exercises, setsByExercise]);
  const [stretching, setStretching] = useState(false);
  const [stretched, setStretched] = useState(false);

  const today = todayISO();
  const bodyweight = profile.weightKg;
  const worked = exercises.map((e) => ({ exercise: e, sets: countedSets(setsByExercise[e.id] ?? []).length }));
  const totalSets = Object.values(setsByExercise).reduce((s, sets) => s + countedSets(sets).length, 0);
  const volume = useMemo(() => sessionVolume(exerciseLogs, bodyweight), [exerciseLogs, bodyweight]);
  const equivalent = volumeEquivalent(volume);
  const milestone = useMemo(() => {
    const before = workoutLogs.reduce((t, w) => t + sessionVolume(w.exerciseLogs, bodyweight), 0);
    return lifetimeMilestone(before, before + volume);
  }, [workoutLogs, bodyweight, volume]);
  const comparison = useMemo(
    () => compareToLast({ workoutName: workout.name, date: today, durationMin, exerciseLogs, light }, workoutLogs, bodyweight),
    [workout.name, today, durationMin, exerciseLogs, workoutLogs, bodyweight, light],
  );
  const factors = useMemo(
    () => feelFactors({ date: today, exerciseLogs, personalBests: records.length, comparison, history: workoutLogs, sleep, food, targets }),
    [today, exerciseLogs, records.length, comparison, workoutLogs, sleep, food, targets],
  );
  const pattern = useMemo(() => {
    if (!feel) return null;
    const rated = workoutLogs.filter((w) => w.feel).map((w) => ({ log: w, feel: w.feel! }));
    return feelPattern([...rated, { log: { id: 'now', date: today, workoutName: workout.name, durationMin }, feel }], sleep, food, targets);
  }, [feel, workoutLogs, today, workout.name, durationMin, sleep, food, targets]);

  // Lead with what explains the feeling: the good after a good one, the bad after a rough one.
  const shownFactors = feel === undefined ? [] : [...factors].sort((a, b) => (a.tone === b.tone ? 0 : (a.tone === 'good') === feel >= 3 ? -1 : 1));

  async function share() {
    const outcome = await shareView(card, `locked-in-${workout.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today}`);
    setShareNote(
      outcome === 'downloaded' ? 'Saved as an image — share it from your downloads.' : outcome === 'failed' || outcome === 'unavailable' ? "Couldn't create the image on this device." : null,
    );
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onBack}>
      {/* Scrolls, so the save button is never pushed off a small screen. */}
      <ScrollView className="flex-1" style={{ backgroundColor: colors.stage }} contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40, gap: 18 }}>
        <Confetti />
        <Text className="text-sm uppercase tracking-wide text-white/50">Workout complete</Text>

        {/* The card that gets shared — what's on screen is what's in the image. */}
        <View ref={card} collapsable={false} className="w-full rounded-3xl overflow-hidden" style={{ maxWidth: 380, backgroundColor: colors.surfaceSolid }} accessibilityLabel="Workout card">
          <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-extrabold tracking-widest text-white">LOCKED IN</Text>
              <Text className="text-xs text-white/80">{fmtDay(today)}</Text>
            </View>
            <Text className="text-2xl font-bold text-white mt-1">{workout.name}</Text>
          </LinearGradient>

          <View className="px-5 py-5 gap-4">
            {volume > 0 && (
              <View className="items-center gap-2" accessibilityLabel={`Lifted ${fmtKg(volume)}${equivalent ? `, ${equivalent.text}` : ''}`}>
                <Text className="text-xs uppercase tracking-wide" style={{ color: colors.textMuted }}>Total lifted</Text>
                <Text className="text-4xl font-extrabold" style={{ color: colors.textPrimary, fontVariant: ['tabular-nums'] }}>
                  {fmtKg(volume)}
                </Text>
                {equivalent && (
                  <>
                    <EmojiRow emoji={equivalent.emoji} count={equivalent.count} />
                    <Text className="text-sm" style={{ color: colors.textSecondary }}>
                      That's {equivalent.text}
                    </Text>
                  </>
                )}
              </View>
            )}

            <View className="flex-row justify-around">
              {[
                { v: `${durationMin}`, l: durationMin === 1 ? 'minute' : 'minutes' },
                { v: `${totalSets}`, l: totalSets === 1 ? 'set logged' : 'sets logged' },
                ...(records.length ? [{ v: `${records.length}`, l: records.length === 1 ? 'personal best' : 'personal bests' }] : []),
                ...(distanceLabel ? [{ v: distanceLabel.split(' ')[0], l: distanceLabel.split(' ')[1] }] : []),
              ].map((s) => (
                <View key={s.l} className="items-center">
                  <Text className="text-xl font-bold" style={{ color: colors.textPrimary }}>{s.v}</Text>
                  <Text className="text-[11px]" style={{ color: colors.textMuted }}>{s.l}</Text>
                </View>
              ))}
            </View>

            {records.length > 0 && (
              <View className="rounded-2xl p-3 gap-1.5" style={{ backgroundColor: tint(0.12, colors.brandLime) }}>
                <View className="flex-row items-center gap-2">
                  <Trophy size={14} color={colors.brandLime} />
                  <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.brandLime }}>
                    {records.length === 1 ? 'New personal best' : `${records.length} new personal bests`}
                  </Text>
                </View>
                {records.slice(0, 4).map((r) => (
                  <View key={`${r.exerciseId}-${r.kind}`}>
                    <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>{r.exerciseName}</Text>
                    <Text className="text-sm" style={{ color: colors.textSecondary }}>{r.headline}</Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>{r.detail}</Text>
                  </View>
                ))}
              </View>
            )}

            {totalSets > 0 && (
              <View className="gap-2">
                <MuscleMap items={worked} label="Worked" height={150} showList={false} />
                <Text className="text-xs text-center" style={{ color: colors.textSecondary }}>
                  {muscleShare(worked).map((m) => `${MUSCLE_LABELS[m.muscle]} ${m.percent}%`).join('  ·  ')}
                </Text>
              </View>
            )}
          </View>
        </View>

        <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Share workout card" onPress={share}
          className="flex-row items-center gap-2 px-5 py-2.5 rounded-full border" style={{ borderColor: 'rgba(255,255,255,0.25)' }}>
          <Share2 size={16} color="white" />
          <Text className="text-sm font-semibold text-white">Share</Text>
        </PressableScale>
        {shareNote && <Text className="text-xs text-white/60 -mt-2">{shareNote}</Text>}

        {cooldown && (
          <PressableScale accessibilityRole="button" accessibilityLabel={stretched ? 'Cool-down done' : `Cool down, about ${cooldown.minutes} min of stretching`} disabled={stretched}
            onPress={() => setStretching(true)} className="w-full flex-row items-center gap-3 p-4 rounded-2xl" style={{ maxWidth: 380, backgroundColor: 'rgba(255,255,255,0.06)' }}>
            <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.18) }}>
              {stretched ? <CheckCircle2 size={18} color={colors.statusGood} /> : <Wind size={18} color={colors.brandPrimary} />}
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-white">{stretched ? 'Stretched — nice' : `Cool down · ~${cooldown.minutes} min stretch`}</Text>
              {!stretched && <Text className="text-xs text-white/60">{cooldown.reason}</Text>}
            </View>
            {!stretched && <ChevronRight size={16} color="rgba(255,255,255,0.5)" />}
          </PressableScale>
        )}
        {stretching && cooldown && (
          <WarmupPlayer routine={cooldown} title="Cool-down" doneLabel="Done" stage={(i) => (i === cooldown.moves.length - 1 ? 'Wind down' : 'Static stretch')}
            onDone={() => { setStretching(false); setStretched(true); }} onClose={() => setStretching(false)} />
        )}

        {milestone && (
          <View className="w-full flex-row items-center gap-3 p-4 rounded-2xl" style={{ maxWidth: 380, backgroundColor: tint(0.14) }} accessibilityLabel={`Milestone: ${milestone.text}`}>
            <Sparkles size={18} color={colors.brandPrimary} />
            <Text className="flex-1 text-sm font-medium text-white">{milestone.text}</Text>
          </View>
        )}

        {comparison && (
          <View className="w-full p-4 rounded-2xl gap-1" style={{ maxWidth: 380, backgroundColor: 'rgba(255,255,255,0.06)' }} accessibilityLabel="Versus last time">
            <Text className="text-xs uppercase tracking-wide text-white/50">Versus last {workout.name} · {fmtDay(comparison.lastDate)}</Text>
            <Text className="text-sm text-white">
              {comparison.volumeDeltaPct >= 0 ? '+' : ''}
              {comparison.volumeDeltaPct}% weight lifted · {comparison.repsDelta >= 0 ? '+' : ''}
              {comparison.repsDelta} reps · {comparison.minutesDelta === 0 ? 'same time' : `${Math.abs(comparison.minutesDelta)} min ${comparison.minutesDelta < 0 ? 'faster' : 'longer'}`}
            </Text>
          </View>
        )}

        <View className="w-full gap-3" style={{ maxWidth: 380 }}>
          <Text className="text-base font-semibold text-white text-center">How did it feel?</Text>
          <View className="flex-row justify-between" accessibilityRole="radiogroup" accessibilityLabel="How it felt">
            {FEELS.map((f) => {
              const on = feel === f.value;
              return (
                <PressableScale key={f.value} hapticStyle="selection" accessibilityRole="radio" aria-checked={on} accessibilityLabel={`Felt ${f.label.toLowerCase()}`}
                  onPress={() => setFeel(f.value)} className="items-center gap-1 px-2 py-2 rounded-2xl"
                  style={{ backgroundColor: on ? tint(0.18) : 'transparent', borderWidth: 1, borderColor: on ? colors.brandPrimary : 'transparent', minWidth: 60 }}>
                  <Text style={{ fontSize: 28, opacity: feel && !on ? 0.45 : 1 }}>{f.emoji}</Text>
                  <Text className="text-[11px]" style={{ color: on ? colors.brandPrimary : 'rgba(255,255,255,0.6)' }}>{f.label}</Text>
                </PressableScale>
              );
            })}
          </View>

          {feel !== undefined && (
            <View className="p-4 rounded-2xl gap-2" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }} accessibilityLabel="Why it felt this way">
              <Text className="text-xs uppercase tracking-wide text-white/50">{feel >= 4 ? 'Why it went well' : feel <= 2 ? 'What may have held you back' : 'What went into it'}</Text>
              {shownFactors.length === 0 ? (
                <Text className="text-sm text-white/70">
                  Nothing stands out. Logging sleep and meals lets the app explain the good days — and the rough ones.
                </Text>
              ) : (
                shownFactors.map((x) => (
                  <View key={x.text} className="flex-row items-center gap-2">
                    {x.tone === 'good' ? <CheckCircle2 size={15} color={colors.statusGood} /> : <AlertCircle size={15} color={colors.statusWarning} />}
                    <Text className="flex-1 text-sm text-white">{x.text}</Text>
                  </View>
                ))
              )}
              {pattern && (
                <Text className="text-xs mt-1" style={{ color: colors.brandPrimary }}>
                  {pattern}
                </Text>
              )}
            </View>
          )}
        </View>

        <View className="w-full gap-3" style={{ maxWidth: 380 }}>
          <TextField keyboardType="numeric" placeholder="Calories burned (optional)" value={caloriesBurned} onChangeText={setCaloriesBurned}
            style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white' }} />
          <TextField placeholder="Notes (optional)" value={notes} onChangeText={setNotes} multiline numberOfLines={2}
            style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)', color: 'white', height: 72, textAlignVertical: 'top' }} />
        </View>
        <View className="w-full flex-row gap-2" style={{ maxWidth: 380 }}>
          <PressableScale onPress={onBack} className="flex-1 py-3 rounded-full border border-white/20 items-center">
            <Text className="text-white text-sm font-medium">Back</Text>
          </PressableScale>
          <PressableScale hapticStyle="success" onPress={() => onSave(caloriesBurned === '' ? undefined : Number(caloriesBurned), notes || undefined, feel)}
            className="flex-1 py-3 rounded-full items-center" style={{ backgroundColor: colors.brandPrimaryDark }}>
            <Text className="text-white text-sm font-semibold">Save</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </Modal>
  );
}
