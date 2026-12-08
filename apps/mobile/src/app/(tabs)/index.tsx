import { useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Flame, Clock, Target, TrendingUp, Pencil, Zap } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ambient from '@/components/ui/ambient';
import { useAppStore } from '@/store/useAppStore';
import { GOAL_LABELS, addDaysISO, mealForHour, mondayOf, parseISODate, todayISO, withinLastDays } from '@fittrack/shared';
import type { FoodEntry } from '@fittrack/shared';
import { computeStreaks, computeRestDayInsight } from '@fittrack/shared';
import { displayWeight, formatHeight, formatWeight, weightUnitLabel, colors } from '@fittrack/shared';
import type { Micronutrients } from '@fittrack/shared';
import Card from '@/components/ui/card';
import StatTile from '@/components/ui/stat-tile';
import CountUp from '@/components/ui/count-up';
import CalorieRing from '@/components/charts/calorie-ring';
import MacroBars from '@/components/charts/macro-bars';
import MicronutrientList from '@/components/micronutrient-list';
import RestDayBanner from '@/components/rest-day-banner';
import SyncStatusBanner from '@/components/sync-status';
import QuickLogCard from '@/components/quick-log-card';
import InsightsCard from '@/components/insights-card';
import RecapCard from '@/components/recap-card';
import { useWeeklyRecap } from '@/hooks/use-weekly-recap';
import MotivationalTagline from '@/components/motivational-tagline';
import Confetti from '@/components/confetti';
import { useStreakCelebration } from '@/hooks/use-streak-celebration';
import { useAdaptiveTargets } from '@/hooks/use-adaptive-targets';
import PressableScale from '@/components/ui/pressable-scale';
import UsualMealRow from '@/components/usual-meal';
import NextStepCard, { useNextStep } from '@/components/next-step-card';
import { WrappedTeaser } from '@/components/wrapped-entry';
import CoachEntry from '@/components/coach-entry';
import UndoToast from '@/components/ui/undo-toast';

export default function OverviewScreen() {
  const profile = useAppStore((s) => s.profile)!; // gated by root layout
  const removeFoodEntry = useAppStore((s) => s.removeFoodEntry);
  // The usual meal for this time of day, logged from here without opening Nutrition at all.
  const [loggedUsual, setLoggedUsual] = useState<{ entries: FoodEntry[]; label: string } | null>(null);
  // Last week's recap, for the first three days of this one — long enough to be seen by anyone who
  // opens the app early in the week, short enough not to sit there until Friday. Once closed it
  // stays closed for that week.
  const recapSeenWeek = useAppStore((s) => s.recapSeenWeek);
  const markRecapSeen = useAppStore((s) => s.markRecapSeen);
  const thisMonday = mondayOf(todayISO());
  const lastWeek = addDaysISO(thisMonday, -7);
  const lastRecap = useWeeklyRecap(lastWeek);
  const showRecap = todayISO() <= addDaysISO(thisMonday, 2) && !!lastRecap && !lastRecap.empty && recapSeenWeek !== lastWeek;
  const foodEntries = useAppStore((s) => s.foodEntries);
  const workoutLogs = useAppStore((s) => s.workoutLogs);
  const weightHistory = useAppStore((s) => s.weightHistory);

  const today = todayISO();

  // These all walk the user's full history, so they're memoized rather than recomputed on every
  // render — by the time someone has a year of logs, `foodEntries` alone is thousands of rows.
  const todaysFood = useMemo(() => foodEntries.filter((f) => f.date === today), [foodEntries, today]);
  const todaysWorkouts = useMemo(() => workoutLogs.filter((w) => w.date === today), [workoutLogs, today]);

  const consumed = useMemo(
    () =>
      todaysFood.reduce(
        (acc, f) => ({
          calories: acc.calories + f.calories * f.quantity,
          proteinG: acc.proteinG + f.proteinG * f.quantity,
          carbsG: acc.carbsG + f.carbsG * f.quantity,
          fatG: acc.fatG + f.fatG * f.quantity,
        }),
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
      ),
    [todaysFood]
  );

  const microTotals = useMemo(() => {
    const totals: Micronutrients = {};
    for (const f of todaysFood) {
      if (!f.micros) continue;
      for (const [k, v] of Object.entries(f.micros)) {
        if (typeof v !== 'number') continue;
        const key = k as keyof Micronutrients;
        totals[key] = (totals[key] ?? 0) + v * f.quantity;
      }
    }
    return totals;
  }, [todaysFood]);

  const { targets } = useAdaptiveTargets(profile);
  const step = useNextStep(profile, targets.proteinG - consumed.proteinG);

  const { workoutMinutesToday, caloriesBurnedToday } = useMemo(
    () => ({
      workoutMinutesToday: todaysWorkouts.reduce((sum, w) => sum + w.durationMin, 0),
      caloriesBurnedToday: todaysWorkouts.reduce((sum, w) => sum + (w.caloriesBurned ?? 0), 0),
    }),
    [todaysWorkouts]
  );

  const weeklyMinutes = useMemo(() => {
    const today = todayISO();
    return workoutLogs.filter((w) => withinLastDays(w.date, today, 7)).reduce((sum, w) => sum + w.durationMin, 0);
  }, [workoutLogs]);

  // The earliest weigh-in by date — not the first one stored, which since backfilling can be a
  // later day filled in after the fact.
  const firstWeighIn = useMemo(
    () => weightHistory.reduce<(typeof weightHistory)[number] | undefined>((min, w) => (!min || w.date < min.date ? w : min), undefined),
    [weightHistory]
  );
  const startWeight = firstWeighIn?.weightKg ?? profile.weightKg;
  const weightDelta = profile.weightKg - startWeight;

  const streaks = useMemo(
    () => computeStreaks(foodEntries, workoutLogs, profile.createdAt.slice(0, 10)),
    [foodEntries, workoutLogs, profile.createdAt]
  );
  const celebrating = useStreakCelebration(streaks.currentStreak);
  const restInsight = useMemo(() => computeRestDayInsight(workoutLogs), [workoutLogs]);

  const summaryStats = useMemo(
    () => [
      { label: 'Age', value: `${profile.age}` },
      { label: 'Height', value: formatHeight(profile.heightCm, profile.unitSystem) },
      { label: 'Weight', value: formatWeight(profile.weightKg, profile.unitSystem) },
      { label: 'Goal', value: GOAL_LABELS[profile.goal] },
      ...(profile.targetWeightKg
        ? [{ label: 'Target', value: `${formatWeight(profile.targetWeightKg, profile.unitSystem)} in ${profile.timeframeWeeks}w` }]
        : []),
    ],
    [profile]
  );

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }} edges={['top']}>
      <Ambient />
      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingVertical: 16, gap: 24 }}>
        <SyncStatusBanner />
        {restInsight.shouldRest && <RestDayBanner consecutiveDays={restInsight.consecutiveTrainedDays} />}

        <LinearGradient
          // A flat fill reads as a placeholder at this size. The diagonal ramp toward the
          // brighter brand tone gives the card depth without adding an image.
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          // Styled inline rather than with className: NativeWind doesn't map className onto
          // expo-linear-gradient, and silently dropping the padding here would be easy to miss.
          style={{ position: 'relative', overflow: 'hidden', borderRadius: 24, padding: 24 }}
        >
          {celebrating && <Confetti />}
          <View className="flex-row items-start justify-between gap-4">
            <View className="flex-1 min-w-0">
              <Text className="text-2xl font-bold text-white">Welcome back, {profile.name.split(' ')[0]}</Text>
              <Text className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.8)' }}>
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
              <View className="flex-row items-center gap-1.5 mt-3">
                <Flame size={14} color={celebrating ? '#fde68a' : '#fcd34d'} />
                {celebrating ? (
                  <Text className="text-sm font-semibold" style={{ color: '#fde68a' }}>
                    {streaks.currentStreak}-day streak! You're on fire — keep it going.
                  </Text>
                ) : (
                  <MotivationalTagline />
                )}
              </View>
            </View>
            <Link href="/profile" asChild>
              <PressableScale
                // Icon-only: the "Edit Profile" label ate enough of the row that a two-word
                // greeting wrapped, orphaning the name on its own line.
                accessibilityLabel="Edit profile"
                accessibilityRole="button"
                className="w-9 h-9 rounded-full items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
              >
                <Pencil size={15} color="#fff" />
              </PressableScale>
            </Link>
          </View>
        </LinearGradient>

        <WrappedTeaser />

        <NextStepCard step={step} profile={profile} onUsualLogged={(entries, label) => setLoggedUsual({ entries, label })} />

        <CoachEntry />

        <Card>
          <View className="flex-row flex-wrap gap-x-8 gap-y-3">
            {summaryStats.map((s) => (
              <View key={s.label}>
                <Text className="text-xs uppercase tracking-wide" style={{ color: colors.textMuted }}>
                  {s.label}
                </Text>
                <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
                  {s.value}
                </Text>
              </View>
            ))}
          </View>
          {profile.expectations ? (
            <View className="flex-row items-start gap-1.5 mt-3 pt-3 border-t" style={{ borderColor: colors.gridline }}>
              <Target size={14} color={colors.textSecondary} style={{ marginTop: 2 }} />
              <Text className="text-sm flex-1" style={{ color: colors.textSecondary }}>
                {profile.expectations}
              </Text>
            </View>
          ) : null}
        </Card>

        {showRecap && lastRecap && (
          <RecapCard recap={lastRecap} title="Last week" onDismiss={() => markRecapSeen(lastWeek)} />
        )}

        {/* When the next step is a meal, the card already offers the usual one. */}
        {step?.kind !== 'meal' && (
          <UsualMealRow meal={mealForHour(new Date().getHours())} date={todayISO()} compact onLogged={(entries, label) => setLoggedUsual({ entries, label })} />
        )}

        <InsightsCard limit={2} />

        <QuickLogCard />

        <View className="flex-row flex-wrap gap-4">
          <View style={{ width: '47%' }}>
            <StatTile
              icon={Flame}
              label="Calories Left"
              value={<CountUp value={Math.max(0, Math.round(targets.calories - consumed.calories + caloriesBurnedToday))} />}
              sub={`of ${targets.calories} kcal`}
              accent={colors.series1}
            />
          </View>
          <View style={{ width: '47%' }}>
            <StatTile
              icon={Clock}
              label="Workout Today"
              value={<CountUp value={workoutMinutesToday} suffix=" min" />}
              sub={todaysWorkouts.map((w) => w.workoutName).join(', ') || 'No workout logged yet'}
              accent={colors.series3}
            />
          </View>
          <View style={{ width: '47%' }}>
            <StatTile
              icon={TrendingUp}
              label="This Week"
              value={<CountUp value={weeklyMinutes} suffix=" min" />}
              sub="total training time"
              accent={colors.series2}
            />
          </View>
          <View style={{ width: '47%' }}>
            <StatTile
              icon={Target}
              label="Weight Change"
              value={
                <CountUp
                  value={displayWeight(weightDelta, profile.unitSystem)}
                  formatter={(n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}`}
                />
              }
              sub={`${weightUnitLabel(profile.unitSystem)} since ${firstWeighIn ? parseISODate(firstWeighIn.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'start'}`}
              accent={colors.series4}
            />
          </View>
          <View style={{ width: '100%' }}>
            <StatTile
              icon={Zap}
              wide
              label="Current Streak"
              value={<CountUp value={streaks.currentStreak} suffix="d" />}
              sub="days logged in a row"
              accent={colors.brandLime}
            />
          </View>
        </View>

        <Card title="Calories Remaining">
          <CalorieRing consumed={consumed.calories} target={targets.calories} burned={caloriesBurnedToday} />
        </Card>

        <Card title="Macros — Consumed vs Target">
          <MacroBars
            protein={{ consumed: consumed.proteinG, target: targets.proteinG }}
            carbs={{ consumed: consumed.carbsG, target: targets.carbsG }}
            fat={{ consumed: consumed.fatG, target: targets.fatG }}
          />
        </Card>

        <Card title="Micronutrients Today">
          {todaysFood.length === 0 ? (
            <Text className="text-sm" style={{ color: colors.textMuted }}>
              No food logged yet today.{' '}
              <Link href="/nutrition" style={{ color: colors.brandPrimary, textDecorationLine: 'underline' }}>
                Log a meal
              </Link>{' '}
              to see your micronutrient breakdown.
            </Text>
          ) : (
            <MicronutrientList totals={microTotals} />
          )}
        </Card>

        <Link href="/progress" asChild>
          <PressableScale
            className="flex-row items-center justify-between p-4 rounded-2xl border"
            style={{ backgroundColor: colors.chartSurface, borderColor: colors.gridline }}
          >
            <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
              View weight trend, strength gains & progress photos
            </Text>
            <Text className="text-sm font-medium" style={{ color: colors.brandPrimary }}>
              Progress →
            </Text>
          </PressableScale>
        </Link>
      </ScrollView>
      {loggedUsual && (
        <UndoToast
          key={loggedUsual.entries[0].id}
          message={`Logged ${loggedUsual.label.toLowerCase()}`}
          onUndo={() => loggedUsual.entries.forEach((e) => removeFoodEntry(e.id))}
          onDone={() => setLoggedUsual(null)}
        />
      )}
    </SafeAreaView>
  );
}
