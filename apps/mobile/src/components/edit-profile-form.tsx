import { useState } from 'react';
import { Download, LogOut, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ambient from '@/components/ui/ambient';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSyncQueue } from '@/lib/sync-queue';
import { supabase } from '@/lib/supabase';
import { shareExport } from '@/lib/export-data';
import type { ActivityLevel, Allergen, Diet, Goal, Profile, Sex, TrainingStyle, UnitSystem } from '@fittrack/shared';
import { ACTIVITY_LABELS, GOAL_LABELS, WEIGHT_RANGE_KG, bmi, planDailyTargets, colors } from '@fittrack/shared';
import Card from './ui/card';
import TargetPlanNote from './target-plan-note';
import WeightInput from './ui/weight-input';
import HeightInput from './ui/height-input';
import UnitToggle from './ui/unit-toggle';
import TextField from './ui/text-field';
import SelectField from './ui/select-field';
import PressableScale from '@/components/ui/pressable-scale';
import { SyncStatusLine } from '@/components/sync-status';
import ReminderCard from './reminder-card';
import DietPicker from './diet-picker';
import AppearancePicker from './appearance-picker';
import HealthConnectCard from './health-connect-card';
import TrainingStylePicker from './training-style-picker';

const GOALS: Goal[] = ['lose_fat', 'build_muscle', 'maintain', 'improve_endurance', 'general_health'];
const ACTIVITIES: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const SEXES: Sex[] = ['male', 'female', 'other'];
const SEX_LABELS: Record<Sex, string> = { male: 'Male', female: 'Female', other: 'Other' };

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text className="text-sm font-medium mb-1.5" style={{ color: colors.textSecondary }}>
      {children}
    </Text>
  );
}

export default function EditProfileForm() {
  const existing = useAppStore((s) => s.profile);
  const setProfile = useAppStore((s) => s.setProfile);
  const authEmail = useAuthStore((s) => s.session?.user.email);
  const signOut = useAuthStore((s) => s.signOut);
  const resetLocalData = useAppStore((s) => s.resetLocalData);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const outcome = await shareExport();
      if (outcome === 'unavailable') {
        Alert.alert('Sharing unavailable', "This device can't open a share sheet, so the export couldn't be handed off.");
      } else if (outcome === 'failed') {
        Alert.alert('Export failed', 'Something went wrong preparing your data. Please try again.');
      }
      // 'shared' and 'downloaded' need no alert — the OS already showed the user what happened.
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) {
        Alert.alert('Could not delete account', error.message ?? 'Please try again.');
        return;
      }
      useSyncQueue.getState().clear();
      resetLocalData();
      await signOut();
    } catch {
      Alert.alert('Could not delete account', 'Check your connection and try again.');
    } finally {
      setDeleting(false);
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Delete account',
      'This permanently deletes your account and all your data — profile, logs, workouts, and photos. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Account', style: 'destructive', onPress: handleDeleteAccount },
      ]
    );
  }

  const [form, setForm] = useState({
    name: existing?.name ?? '',
    age: existing?.age ?? 28,
    sex: (existing?.sex ?? 'male') as Sex,
    heightCm: existing?.heightCm ?? 175,
    weightKg: existing?.weightKg ?? 75,
    goal: (existing?.goal ?? 'build_muscle') as Goal,
    targetWeightKg: existing?.targetWeightKg ?? 75,
    timeframeWeeks: existing?.timeframeWeeks ?? 12,
    expectations: existing?.expectations ?? '',
    activityLevel: (existing?.activityLevel ?? 'moderate') as ActivityLevel,
    preferredDaysPerWeek: existing?.preferredDaysPerWeek ?? 4,
    unitSystem: (existing?.unitSystem ?? 'metric') as UnitSystem,
    diet: (existing?.diet ?? 'anything') as Diet,
    allergies: (existing?.allergies ?? []) as Allergen[],
    trainingStyle: (existing?.trainingStyle ?? 'gym') as TrainingStyle,
  });

  function submit() {
    if (!form.name.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    // Saved weight becomes today's weigh-in and drives every target, so a typo here is as costly as
    // one in the daily log. Same bounds as onboarding.
    const outOfRange = (kg: number) => !(kg >= WEIGHT_RANGE_KG.min && kg <= WEIGHT_RANGE_KG.max);
    if (outOfRange(Number(form.weightKg)) || outOfRange(Number(form.targetWeightKg))) {
      Alert.alert('Check your weight', 'Current and target weight should both be realistic bodyweights.');
      return;
    }
    const profile: Profile = {
      // Fields this form doesn't edit (the active plan, for one) carry over rather than being
      // dropped — saving a goal change used to quietly end the plan you were following.
      ...existing,
      ...form,
      age: Number(form.age),
      heightCm: Number(form.heightCm),
      weightKg: Number(form.weightKg),
      targetWeightKg: Number(form.targetWeightKg),
      timeframeWeeks: Number(form.timeframeWeeks),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    setProfile(profile);
  }

  const preview: Profile = {
    ...form,
    age: Number(form.age),
    heightCm: Number(form.heightCm),
    weightKg: Number(form.weightKg),
    targetWeightKg: Number(form.targetWeightKg),
    timeframeWeeks: Number(form.timeframeWeeks),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  const targets = form.heightCm && form.weightKg && form.age ? planDailyTargets(preview) : null;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <Ambient />
      <ScrollView className="flex-1 px-5 py-4" contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Text className="text-2xl font-bold mb-1" style={{ color: colors.textPrimary }}>
          Edit Profile
        </Text>
        <Text className="text-sm mb-6" style={{ color: colors.textSecondary }}>
          This powers your calorie & macro targets and personalizes your dashboard.
        </Text>

        <View className="gap-6">
          <HealthConnectCard />

          <Card title="Appearance">
            <AppearancePicker />
          </Card>

          <Card title="About you">
            <View className="flex-row justify-end mb-4">
              <UnitToggle value={form.unitSystem} onChange={(unitSystem) => setForm((f) => ({ ...f, unitSystem }))} />
            </View>
            <View className="gap-4">
              <View>
                <FieldLabel>Name</FieldLabel>
                <TextField value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="Jane Doe" />
              </View>
              <View className="flex-row gap-4">
                <View className="flex-1">
                  <FieldLabel>Age</FieldLabel>
                  <TextField
                    keyboardType="numeric"
                    value={String(form.age)}
                    onChangeText={(v) => setForm((f) => ({ ...f, age: Number(v) || 0 }))}
                  />
                </View>
                <View className="flex-1">
                  <FieldLabel>Sex</FieldLabel>
                  <SelectField
                    value={form.sex}
                    onChange={(sex) => setForm((f) => ({ ...f, sex }))}
                    options={SEXES.map((s) => ({ value: s, label: SEX_LABELS[s] }))}
                  />
                </View>
              </View>
              <View>
                <FieldLabel>Height</FieldLabel>
                <HeightInput
                  valueCm={form.heightCm}
                  onChangeCm={(heightCm) => setForm((f) => ({ ...f, heightCm: heightCm === '' ? 0 : heightCm }))}
                  unit={form.unitSystem}
                />
              </View>
              <View>
                <FieldLabel>Current weight</FieldLabel>
                <WeightInput
                  valueKg={form.weightKg}
                  onChangeKg={(weightKg) => setForm((f) => ({ ...f, weightKg: weightKg === '' ? 0 : weightKg }))}
                  unit={form.unitSystem}
                />
              </View>
            </View>
          </Card>

          <Card title="Where you train">
            <TrainingStylePicker value={form.trainingStyle} onChange={(trainingStyle) => setForm((f) => ({ ...f, trainingStyle }))} />
          </Card>

          <Card title="How you eat">
            <DietPicker
              diet={form.diet}
              allergies={form.allergies}
              onDiet={(diet) => setForm((f) => ({ ...f, diet }))}
              onAllergies={(allergies) => setForm((f) => ({ ...f, allergies }))}
            />
          </Card>

          <Card title="Your goal">
            <View className="gap-4">
              <View>
                <FieldLabel>Primary goal</FieldLabel>
                <SelectField
                  value={form.goal}
                  onChange={(goal) => setForm((f) => ({ ...f, goal }))}
                  options={GOALS.map((g) => ({ value: g, label: GOAL_LABELS[g] }))}
                />
              </View>
              <View className="flex-row gap-4">
                <View className="flex-1">
                  <FieldLabel>Target weight</FieldLabel>
                  <WeightInput
                    valueKg={form.targetWeightKg}
                    onChangeKg={(targetWeightKg) => setForm((f) => ({ ...f, targetWeightKg: targetWeightKg === '' ? 0 : targetWeightKg }))}
                    unit={form.unitSystem}
                  />
                </View>
                <View className="flex-1">
                  <FieldLabel>Timeframe (weeks)</FieldLabel>
                  <TextField
                    keyboardType="numeric"
                    value={String(form.timeframeWeeks)}
                    onChangeText={(v) => setForm((f) => ({ ...f, timeframeWeeks: Number(v) || 0 }))}
                  />
                </View>
              </View>
              <View>
                <FieldLabel>Activity level</FieldLabel>
                <SelectField
                  value={form.activityLevel}
                  onChange={(activityLevel) => setForm((f) => ({ ...f, activityLevel }))}
                  options={ACTIVITIES.map((a) => ({ value: a, label: ACTIVITY_LABELS[a] }))}
                />
              </View>
              <View>
                <FieldLabel>How many days a week can you train?</FieldLabel>
                <TextField
                  keyboardType="numeric"
                  value={String(form.preferredDaysPerWeek)}
                  onChangeText={(v) => setForm((f) => ({ ...f, preferredDaysPerWeek: Number(v) || 0 }))}
                />
              </View>
              <View>
                <FieldLabel>What do you expect to achieve? (optional notes)</FieldLabel>
                <TextField
                  multiline
                  numberOfLines={3}
                  value={form.expectations}
                  onChangeText={(expectations) => setForm((f) => ({ ...f, expectations }))}
                  placeholder="e.g. Lose 5kg and feel stronger in daily life, be able to do 10 pull-ups, run a 5k..."
                  style={{ minHeight: 84, textAlignVertical: 'top' }}
                />
              </View>
            </View>
          </Card>

          {targets && (
            <Card title="Your calculated daily targets">
              <View className="flex-row flex-wrap gap-4 justify-around">
                {[
                  { value: `${targets.calories}`, label: 'kcal / day' },
                  { value: `${targets.proteinG}g`, label: 'protein' },
                  { value: `${targets.carbsG}g`, label: 'carbs' },
                  { value: `${targets.fatG}g`, label: 'fat' },
                ].map((s) => (
                  <View key={s.label} className="items-center">
                    <Text className="text-xl font-bold" style={{ color: colors.textPrimary }}>
                      {s.value}
                    </Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>
                      {s.label}
                    </Text>
                  </View>
                ))}
              </View>
              <Text className="text-xs mt-3 text-center" style={{ color: colors.textMuted }}>
                BMI: {bmi(preview).toFixed(1)} — targets recalculate automatically as your weight & activity change.
              </Text>
              <TargetPlanNote profile={preview} plan={targets} />
            </Card>
          )}

          <PressableScale hapticStyle="success"
            onPress={submit}
            className="w-full py-3.5 rounded-full items-center"
            style={{ backgroundColor: colors.brandPrimaryDark }}
          >
            <Text className="text-white font-semibold">Save Changes</Text>
          </PressableScale>

          <ReminderCard />

          <Card title="Account">
            {authEmail && (
              <Text className="text-sm" style={{ color: colors.textSecondary }}>
                Signed in as {authEmail}
              </Text>
            )}
            <View className="mt-1 mb-4">
              <SyncStatusLine />
            </View>
            <PressableScale
              onPress={handleExport}
              disabled={exporting}
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 py-2.5 rounded-lg border mb-2"
              style={{ borderColor: colors.gridline, opacity: exporting ? 0.5 : 1 }}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <Download size={15} color={colors.textPrimary} />
              )}
              <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                {exporting ? 'Preparing…' : 'Export my data'}
              </Text>
            </PressableScale>

            {confirmingSignOut ? (
              // Asked in place rather than in a system alert: an alert with buttons does nothing on
              // web, and this way the question sits next to the button that raised it.
              <View className="rounded-lg border p-3" style={{ borderColor: colors.gridline }}>
                <Text className="text-sm mb-3" style={{ color: colors.textSecondary }}>
                  Sign out of this device? Your data stays in your account — sign back in any time to pick up where you left off.
                </Text>
                <View className="flex-row gap-2">
                  <PressableScale
                    accessibilityRole="button"
                    onPress={() => setConfirmingSignOut(false)}
                    className="flex-1 items-center py-2.5 rounded-lg border"
                    style={{ borderColor: colors.gridline }}
                  >
                    <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>
                      Cancel
                    </Text>
                  </PressableScale>
                  <PressableScale
                    accessibilityRole="button"
                    hapticStyle="warning"
                    onPress={() => void signOut()}
                    className="flex-1 items-center py-2.5 rounded-lg"
                    style={{ backgroundColor: colors.statusCritical }}
                  >
                    <Text className="text-white text-sm font-semibold">Yes, sign out</Text>
                  </PressableScale>
                </View>
              </View>
            ) : (
              <PressableScale
                accessibilityRole="button"
                onPress={() => setConfirmingSignOut(true)}
                className="flex-row items-center justify-center gap-2 py-2.5 rounded-lg border"
                style={{ borderColor: colors.gridline }}
              >
                <LogOut size={15} color={colors.statusCritical} />
                <Text className="text-sm font-medium" style={{ color: colors.statusCritical }}>
                  Sign out
                </Text>
              </PressableScale>
            )}

            <PressableScale hapticStyle="warning"
              onPress={confirmDeleteAccount}
              disabled={deleting}
              className="flex-row items-center justify-center gap-2 py-2.5 rounded-lg border mt-2"
              style={{ borderColor: colors.gridline, opacity: deleting ? 0.5 : 1 }}
            >
              {deleting ? (
                <ActivityIndicator size="small" color={colors.statusCritical} />
              ) : (
                <Trash2 size={15} color={colors.statusCritical} />
              )}
              <Text className="text-sm font-medium" style={{ color: colors.statusCritical }}>
                {deleting ? 'Deleting…' : 'Delete Account'}
              </Text>
            </PressableScale>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
