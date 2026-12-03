import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ArrowRight, CheckCircle2, Droplet, Dumbbell, Scale, Utensils, Beef } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { NextStep, Profile } from '@fittrack/shared';
import { checkWeighIn, colors, estimateMinutes, formatWater, nextStep, todayISO, waterQuickAddsMl, waterTargetMl } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { weighInMessage } from '@/lib/entry-messages';
import UsualMealRow, { MEAL_NAMES, useUsualMeal } from './usual-meal';
import AddFoodModal from './add-food-modal';
import WeightInput from './ui/weight-input';
import PressableScale from './ui/pressable-scale';

const WEEKDAY = () => new Date().toLocaleDateString('en-US', { weekday: 'short' });

/** What the Overview needs to work out the next step: today's state from the store and the hour. */
export function useNextStep(profile: Profile, proteinLeft: number): NextStep | null {
  const foodEntries = useAppStore((s) => s.foodEntries);
  const weightHistory = useAppStore((s) => s.weightHistory);
  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const waterHistory = useAppStore((s) => s.waterHistory);
  const scheduled = useAppStore((s) => s.scheduledWorkouts.find((w) => w.day === WEEKDAY()));
  const today = todayISO();
  const hour = new Date().getHours();
  return useMemo(() => {
    const trainedToday = workoutLogs.some((l) => l.date === today);
    return nextStep({
      hour,
      today,
      loggedMeals: [...new Set(foodEntries.filter((f) => f.date === today).map((f) => f.meal))],
      weighInDates: weightHistory.map((w) => w.date),
      workoutToday: scheduled && scheduled.exercises.length > 0 ? { name: scheduled.name, exercises: scheduled.exercises.length } : null,
      trainedToday,
      proteinLeft,
      waterMl: waterHistory.find((w) => w.date === today)?.ml ?? 0,
      waterTargetMl: waterTargetMl(profile.sex, trainedToday),
    });
  }, [foodEntries, weightHistory, workoutLogs, waterHistory, scheduled, today, hour, proteinLeft, profile.sex]);
}

/**
 * The top of the Overview: one thing to do now, and the button that does it.
 *
 * Weigh in, log the meal for the hour (the usual one in one tap when there is one), start today's
 * workout, close the protein gap, catch up on water — whichever matters most at this point in the
 * day. When nothing does, it says the day is on track.
 */
export default function NextStepCard({
  step,
  profile,
  onUsualLogged,
}: {
  step: NextStep | null;
  profile: Profile;
  onUsualLogged: Parameters<typeof UsualMealRow>[0]['onLogged'];
}) {
  const usual = useUsualMeal(step?.kind === 'meal' ? step.meal : 'snack', todayISO());

  if (!step) {
    return (
      <Shell icon={<CheckCircle2 size={16} color={colors.brandLime} />} title="On track" accessibilityLabel="Next step: none, you're on track today">
        <Text className="text-sm" style={{ color: colors.textSecondary }}>
          Nothing needs doing right now. Nice work.
        </Text>
      </Shell>
    );
  }
  switch (step.kind) {
    case 'weigh_in':
      return <WeighIn profile={profile} />;
    case 'meal':
      return usual ? (
        <Shell icon={<Utensils size={16} color={colors.brandPrimary} />} title={`Log ${MEAL_NAMES[step.meal]}`} accessibilityLabel={`Next step: log ${MEAL_NAMES[step.meal]}`}>
          <UsualMealRow meal={step.meal} date={todayISO()} compact onLogged={onUsualLogged} />
        </Shell>
      ) : (
        <LogMeal meal={step.meal} />
      );
    case 'workout':
      return <Workout name={step.name} exercises={step.exercises} />;
    case 'protein':
      return (
        <Shell icon={<Beef size={16} color={colors.brandPrimary} />} title="Protein" accessibilityLabel={`Next step: ${step.proteinLeft} g protein to go`}>
          <Row text={`${step.proteinLeft} g protein to go today. Your usual foods can close it.`} action="See what fits" onPress={() => router.push('/nutrition')} />
        </Shell>
      );
    case 'water':
      return <Water profile={profile} behindMl={step.behindMl} />;
  }
}

function Shell({ icon, title, accessibilityLabel, children }: { icon: React.ReactNode; title: string; accessibilityLabel: string; children: React.ReactNode }) {
  return (
    <View className="p-4 rounded-2xl gap-3" style={{ backgroundColor: colors.chartSurface, borderWidth: 1, borderColor: 'rgba(34,211,238,0.25)' }} accessibilityLabel={accessibilityLabel}>
      <View className="flex-row items-center gap-2">
        {icon}
        <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
          Next step · <Text style={{ color: colors.brandPrimary }}>{title}</Text>
        </Text>
      </View>
      {children}
    </View>
  );
}

function Row({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View className="flex-row items-center gap-3">
      <Text className="flex-1 text-sm" style={{ color: colors.textPrimary }}>
        {text}
      </Text>
      <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={onPress} className="flex-row items-center gap-1 px-4 py-2 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
        <Text className="text-white text-sm font-semibold">{action}</Text>
        <ArrowRight size={14} color="white" />
      </PressableScale>
    </View>
  );
}

function LogMeal({ meal }: { meal: keyof typeof MEAL_NAMES }) {
  const [adding, setAdding] = useState(false);
  return (
    <Shell icon={<Utensils size={16} color={colors.brandPrimary} />} title={`Log ${MEAL_NAMES[meal]}`} accessibilityLabel={`Next step: log ${MEAL_NAMES[meal]}`}>
      <Row text={`Nothing logged for ${MEAL_NAMES[meal]} yet.`} action={`Add ${MEAL_NAMES[meal]}`} onPress={() => setAdding(true)} />
      {adding && <AddFoodModal meal={meal} onClose={() => setAdding(false)} />}
    </Shell>
  );
}

function Workout({ name, exercises }: { name: string; exercises: number }) {
  const scheduled = useAppStore((s) => s.scheduledWorkouts.find((w) => w.day === WEEKDAY()));
  const minutes = scheduled ? estimateMinutes(scheduled.exercises) : null;
  return (
    <Shell icon={<Dumbbell size={16} color={colors.brandPrimary} />} title="Train" accessibilityLabel={`Next step: ${name} workout`}>
      <Row
        text={`${name} is on for today · ${exercises} exercises${minutes ? `, about ${minutes} min` : ''}.`}
        action="Go"
        onPress={() => router.push('/workouts')}
      />
    </Shell>
  );
}

function Water({ profile, behindMl }: { profile: Profile; behindMl: number }) {
  const addWater = useAppStore((s) => s.addWater);
  const [glass] = waterQuickAddsMl(profile.unitSystem);
  return (
    <Shell icon={<Droplet size={16} color={colors.brandPrimary} />} title="Water" accessibilityLabel={`Next step: water, ${formatWater(behindMl, profile.unitSystem)} behind`}>
      <Row text={`About ${formatWater(behindMl, profile.unitSystem)} behind on water for this time of day.`} action={`+${formatWater(glass, profile.unitSystem)}`} onPress={() => addWater(glass)} />
    </Shell>
  );
}

function WeighIn({ profile }: { profile: Profile }) {
  const weightHistory = useAppStore((s) => s.weightHistory);
  const updateWeight = useAppStore((s) => s.updateWeight);
  const [kg, setKg] = useState<number | ''>('');
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const last = [...weightHistory].sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg ?? profile.weightKg;

  function save() {
    if (kg === '') return;
    const today = todayISO();
    const check = checkWeighIn(kg, today, weightHistory);
    if (check.kind === 'invalid' || (check.kind === 'unusual' && !confirming)) {
      setProblem(weighInMessage(check, profile.unitSystem));
      setConfirming(check.kind === 'unusual');
      return;
    }
    updateWeight(kg, today);
  }

  return (
    <Shell icon={<Scale size={16} color={colors.brandPrimary} />} title="Weigh in" accessibilityLabel="Next step: morning weigh-in">
      <Text className="text-sm" style={{ color: colors.textPrimary }}>
        Morning weigh-in — same time each day keeps the trend honest.
      </Text>
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <WeightInput
            valueKg={kg}
            onChangeKg={(v) => {
              setKg(v);
              setProblem(null);
              setConfirming(false);
            }}
            unit={profile.unitSystem}
            placeholderKg={last}
            accessibilityLabel="Today's weight"
          />
        </View>
        <PressableScale hapticStyle="success" accessibilityRole="button" accessibilityLabel="Save weigh-in" onPress={save} className="px-5 py-3 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
          <Text className="text-white text-sm font-semibold">{confirming ? 'Save anyway' : 'Save'}</Text>
        </PressableScale>
      </View>
      {problem && (
        <Text className="text-xs" style={{ color: colors.statusWarning }} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      )}
    </Shell>
  );
}
