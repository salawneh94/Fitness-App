import { useMemo, useState } from 'react';
import { ChevronLeft, Info, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { AreaFrequency, BodyArea, BuiltDay, Emphasis, EquipmentKind, Experience, TrainingPrefs, Weekday } from '@fittrack/shared';
import { BODY_AREAS, CARDIO_CHOICES, buildPlan, colors } from '@fittrack/shared';
import MuscleMap from './muscle-map';
import PressableScale from './ui/pressable-scale';

const DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const KIT: { id: EquipmentKind; label: string }[] = [
  { id: 'barbell', label: 'Barbells' },
  { id: 'dumbbell', label: 'Dumbbells' },
  { id: 'cable', label: 'Cables' },
  { id: 'machine', label: 'Machines' },
  { id: 'bodyweight', label: 'Bodyweight & bars' },
];
const EXPERIENCE: { id: Experience; label: string; note: string }[] = [
  { id: 'beginner', label: 'Beginner', note: 'Under a year of regular training.' },
  { id: 'intermediate', label: 'Intermediate', note: '1–3 years; comfortable with the main lifts.' },
  { id: 'advanced', label: 'Advanced', note: '3+ years of consistent, structured training.' },
];
const PAGES = ['Your week', 'Where you train', 'Muscles', 'Cardio', 'Your plan'];

function Chip({ label, on, onPress, kind = 'radio', a11y }: { label: string; on: boolean; onPress: () => void; kind?: 'radio' | 'checkbox'; a11y?: string }) {
  return (
    <PressableScale
      hapticStyle="selection"
      accessibilityRole={kind}
      aria-checked={on}
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      className="px-3.5 py-2 rounded-full border"
      style={{ borderColor: on ? colors.brandPrimary : colors.gridline, backgroundColor: on ? 'rgba(34,211,238,0.12)' : 'transparent' }}
    >
      <Text className="text-xs font-medium" style={{ color: on ? colors.brandPrimary : colors.textSecondary }}>
        {label}
      </Text>
    </PressableScale>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <View>
        <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
          {title}
        </Text>
        {sub && (
          <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
            {sub}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const byDay = (a: Weekday, b: Weekday) => DAYS.indexOf(a) - DAYS.indexOf(b);

/**
 * "Build my plan": a few questions, then a week built from the answers — the days, the time, the
 * experience; gym or home each day and the kit at each; how much and how often each body area; and
 * cardio. The last page shows the plan, with the reasoning, and any exercise can be ruled out with
 * one tap — the week rebuilds around it.
 */
export default function PlanBuilder({
  initial,
  onClose,
  onSave,
  saveLabel = 'Use this plan',
}: {
  initial: TrainingPrefs;
  onClose: () => void;
  onSave: (prefs: TrainingPrefs, days: BuiltDay[]) => void;
  saveLabel?: string;
}) {
  const [page, setPage] = useState(0);
  const [p, setP] = useState<TrainingPrefs>(initial);
  const patch = (u: Partial<TrainingPrefs>) => setP((x) => ({ ...x, ...u }));
  const setArea = (a: BodyArea, u: Partial<TrainingPrefs['areas'][BodyArea]>) => setP((x) => ({ ...x, areas: { ...x.areas, [a]: { ...x.areas[a], ...u } } }));
  const plan = useMemo(() => buildPlan(p), [p]);
  const trainingDays = [...new Set([...p.strengthDays, ...p.cardio.days])].sort(byDay);
  const canNext = page !== 0 || p.strengthDays.length > 0;
  const last = page === PAGES.length - 1;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-center justify-between px-5 pt-5 pb-2">
          <View>
            <Text className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>
              Build my plan · {page + 1} of {PAGES.length}
            </Text>
            <Text className="text-xl font-bold" style={{ color: colors.textPrimary }} accessibilityRole="header">
              {PAGES[page]}
            </Text>
          </View>
          <PressableScale accessibilityLabel="Close plan builder" accessibilityRole="button" onPress={onClose} className="p-1">
            <X size={20} color={colors.textPrimary} />
          </PressableScale>
        </View>
        <View className="flex-row gap-1 px-5 mb-3">
          {PAGES.map((_, i) => (
            <View key={i} className="flex-1 h-1 rounded-full" style={{ backgroundColor: i <= page ? colors.brandPrimary : colors.gridline }} />
          ))}
        </View>

        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingBottom: 120, gap: 22 }}>
          {page === 0 && (
            <>
              <Section title="Which days do you lift?" sub={`${p.strengthDays.length} ${p.strengthDays.length === 1 ? 'day' : 'days'} a week`}>
                <View className="flex-row flex-wrap gap-2">
                  {DAYS.map((d) => (
                    <Chip key={d} kind="checkbox" label={d} a11y={`Lift on ${d}`} on={p.strengthDays.includes(d)}
                      onPress={() => patch({ strengthDays: toggle(p.strengthDays, d).sort(byDay) })} />
                  ))}
                </View>
              </Section>
              <Section title="How long is a session?">
                <View className="flex-row flex-wrap gap-2">
                  {[30, 45, 60, 75, 90].map((m) => (
                    <Chip key={m} label={`${m} min`} on={p.sessionMinutes === m} onPress={() => patch({ sessionMinutes: m })} />
                  ))}
                </View>
              </Section>
              <Section title="How experienced are you?" sub="It sets the volume, and how hard the exercise variations are.">
                <View className="gap-2">
                  {EXPERIENCE.map((x) => {
                    const on = p.experience === x.id;
                    return (
                      <PressableScale key={x.id} hapticStyle="selection" accessibilityRole="radio" aria-checked={on} accessibilityLabel={x.label}
                        onPress={() => patch({ experience: x.id })} className="px-4 py-3 rounded-2xl border-2"
                        style={{ borderColor: on ? colors.brandPrimary : colors.gridline, backgroundColor: on ? 'rgba(34,211,238,0.1)' : 'transparent' }}>
                        <Text className="text-sm font-medium" style={{ color: colors.textPrimary }}>{x.label}</Text>
                        <Text className="text-xs" style={{ color: colors.textMuted }}>{x.note}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </Section>
            </>
          )}

          {page === 1 && (
            <>
              <Section title="Gym or home, each day" sub="Home days are built from the kit you have at home.">
                <View className="gap-2">
                  {trainingDays.map((d) => {
                    const home = p.homeDays.includes(d);
                    return (
                      <View key={d} className="flex-row items-center justify-between">
                        <Text className="text-sm" style={{ color: colors.textPrimary }}>
                          {d}
                          <Text style={{ color: colors.textMuted }}>{p.strengthDays.includes(d) ? '' : ' · cardio'}</Text>
                        </Text>
                        <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel={`${d} location`}>
                          <Chip label="Gym" a11y={`${d} at the gym`} on={!home} onPress={() => patch({ homeDays: p.homeDays.filter((x) => x !== d) })} />
                          <Chip label="Home" a11y={`${d} at home`} on={home} onPress={() => patch({ homeDays: [...new Set([...p.homeDays, d])] })} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </Section>
              {trainingDays.some((d) => !p.homeDays.includes(d)) && (
                <Section title="What will you use at the gym?">
                  <View className="flex-row flex-wrap gap-2">
                    {KIT.map((k) => (
                      <Chip key={k.id} kind="checkbox" label={k.label} a11y={`Gym: ${k.label}`} on={p.gymKit.includes(k.id)} onPress={() => patch({ gymKit: toggle(p.gymKit, k.id) })} />
                    ))}
                  </View>
                </Section>
              )}
              {p.homeDays.length > 0 && (
                <Section title="What do you have at home?">
                  <View className="flex-row flex-wrap gap-2">
                    {KIT.map((k) => (
                      <Chip key={k.id} kind="checkbox" label={k.label} a11y={`Home: ${k.label}`} on={p.homeKit.includes(k.id)} onPress={() => patch({ homeKit: toggle(p.homeKit, k.id) })} />
                    ))}
                  </View>
                </Section>
              )}
              <Section title="Anything you prefer?" sub="Used first when there's a choice — machines over barbells, say.">
                <View className="flex-row flex-wrap gap-2">
                  {KIT.map((k) => (
                    <Chip key={k.id} kind="checkbox" label={k.label} a11y={`Prefer ${k.label}`} on={p.favoriteKit.includes(k.id)} onPress={() => patch({ favoriteKit: toggle(p.favoriteKit, k.id) })} />
                  ))}
                </View>
              </Section>
            </>
          )}

          {page === 2 && (
            <>
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                How much each area gets, and how many times a week. "Auto" trains it twice a week where the days allow.
              </Text>
              {BODY_AREAS.map((a) => (
                <View key={a.id} className="gap-2 p-3 rounded-2xl" style={{ backgroundColor: colors.chartSurface }}>
                  <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>{a.label}</Text>
                  <View className="flex-row flex-wrap gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={`${a.label} emphasis`}>
                    {(['less', 'normal', 'more'] as Emphasis[]).map((e) => (
                      <Chip key={e} label={e === 'less' ? 'Less' : e === 'normal' ? 'Normal' : 'More'} a11y={`${a.label}: ${e}`} on={p.areas[a.id].emphasis === e} onPress={() => setArea(a.id, { emphasis: e })} />
                    ))}
                  </View>
                  <View className="flex-row flex-wrap gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={`${a.label} times a week`}>
                    {(['auto', 0, 1, 2, 3] as AreaFrequency[]).map((f) => (
                      <Chip key={String(f)} label={f === 'auto' ? 'Auto' : f === 0 ? 'Skip' : `${f}× a week`} a11y={`${a.label}: ${f === 'auto' ? 'auto' : f === 0 ? 'skip' : `${f} times a week`}`}
                        on={p.areas[a.id].frequency === f} onPress={() => setArea(a.id, { frequency: f })} />
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}

          {page === 3 && (
            <>
              <Section title="Which days for cardio?" sub="On a lifting day it goes after the weights, inside the session time.">
                <View className="flex-row flex-wrap gap-2">
                  {DAYS.map((d) => (
                    <Chip key={d} kind="checkbox" label={p.strengthDays.includes(d) ? `${d} +` : d} a11y={`Cardio on ${d}`} on={p.cardio.days.includes(d)}
                      onPress={() => patch({ cardio: { ...p.cardio, days: toggle(p.cardio.days, d).sort(byDay) } })} />
                  ))}
                </View>
                {p.cardio.days.length === 0 && (
                  <Text className="text-xs" style={{ color: colors.textMuted }}>No cardio — that's fine too.</Text>
                )}
              </Section>
              {p.cardio.days.length > 0 && (
                <>
                  <Section title="What kind?">
                    <View className="flex-row flex-wrap gap-2">
                      {CARDIO_CHOICES.map((c) => (
                        <Chip key={c.id} label={c.label} on={p.cardio.activity === c.id} onPress={() => patch({ cardio: { ...p.cardio, activity: c.id } })} />
                      ))}
                    </View>
                  </Section>
                  <Section title="For how long?">
                    <View className="flex-row flex-wrap gap-2">
                      {[15, 20, 30, 45].map((m) => (
                        <Chip key={m} label={`${m} min`} a11y={`Cardio ${m} min`} on={p.cardio.minutes === m} onPress={() => patch({ cardio: { ...p.cardio, minutes: m } })} />
                      ))}
                    </View>
                  </Section>
                </>
              )}
            </>
          )}

          {page === 4 && (
            <>
              <View className="p-4 rounded-2xl gap-2" style={{ backgroundColor: colors.chartSurface }} accessibilityLabel="Plan summary">
                <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>Each week</Text>
                {plan.summary.map((s) => (
                  <View key={s.area} className="flex-row justify-between">
                    <Text className="text-sm" style={{ color: colors.textPrimary }}>{BODY_AREAS.find((a) => a.id === s.area)!.label}</Text>
                    <Text className="text-sm" style={{ color: colors.textSecondary }}>
                      {s.timesPerWeek}× · {s.sets} sets
                    </Text>
                  </View>
                ))}
                {p.cardio.days.length > 0 && (
                  <View className="flex-row justify-between">
                    <Text className="text-sm" style={{ color: colors.textPrimary }}>Cardio</Text>
                    <Text className="text-sm" style={{ color: colors.textSecondary }}>{p.cardio.days.length}× · {p.cardio.minutes} min</Text>
                  </View>
                )}
              </View>
              {plan.notes.map((n) => (
                <View key={n} className="flex-row gap-2 p-3 rounded-2xl" style={{ backgroundColor: 'rgba(251,191,36,0.10)' }}>
                  <Info size={14} color={colors.statusWarning} style={{ marginTop: 2 }} />
                  <Text className="flex-1 text-xs" style={{ color: colors.statusWarning }}>{n}</Text>
                </View>
              ))}
              <View className="p-4 rounded-2xl" style={{ backgroundColor: colors.chartSurface }}>
                <MuscleMap label="The week trains" height={170}
                  items={plan.days.flatMap((d) => d.exercises.filter((e) => e.category !== 'cardio').map((e) => ({ exercise: e, sets: e.sets ?? 3 })))} />
              </View>
              {plan.days.map((d) => (
                <View key={d.day} className="p-4 rounded-2xl gap-2" style={{ backgroundColor: colors.chartSurface }} accessibilityLabel={`${d.day}: ${d.name}`}>
                  <View className="flex-row justify-between items-baseline">
                    <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>
                      {d.day} · {d.name}
                    </Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>~{d.minutes} min</Text>
                  </View>
                  {d.exercises.map((e) => (
                    <View key={e.id} className="flex-row items-center gap-2">
                      <Text className="flex-1 text-sm" style={{ color: colors.textSecondary }} numberOfLines={1}>
                        {e.name}
                      </Text>
                      <Text className="text-xs" style={{ color: colors.textMuted }}>
                        {e.category === 'cardio' ? e.notes : `${e.sets} × ${e.reps}`}
                      </Text>
                      {e.category !== 'cardio' && (
                        <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`Not ${e.name}`}
                          onPress={() => patch({ avoid: [...p.avoid, e.id] })} className="p-1">
                          <X size={14} color={colors.textMuted} />
                        </PressableScale>
                      )}
                    </View>
                  ))}
                </View>
              ))}
              {p.avoid.length > 0 && (
                <PressableScale hapticStyle="selection" accessibilityRole="button" onPress={() => patch({ avoid: [] })}>
                  <Text className="text-xs" style={{ color: colors.brandPrimary }}>
                    Bring back the {p.avoid.length} {p.avoid.length === 1 ? 'exercise' : 'exercises'} you ruled out
                  </Text>
                </PressableScale>
              )}
            </>
          )}
        </ScrollView>

        <View className="absolute left-0 right-0 bottom-0 flex-row gap-2 px-5 pt-3 pb-8 border-t" style={{ backgroundColor: colors.background, borderColor: colors.gridline }}>
          {page > 0 && (
            <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Back" onPress={() => setPage(page - 1)}
              className="px-4 py-3 rounded-full border flex-row items-center" style={{ borderColor: colors.gridline }}>
              <ChevronLeft size={16} color={colors.textPrimary} />
              <Text className="text-sm" style={{ color: colors.textPrimary }}>Back</Text>
            </PressableScale>
          )}
          <PressableScale
            hapticStyle={last ? 'success' : 'selection'}
            accessibilityRole="button"
            disabled={!canNext}
            onPress={() => (last ? onSave(p, plan.days) : setPage(page + 1))}
            className="flex-1 py-3 rounded-full items-center"
            style={{ backgroundColor: colors.brandPrimaryDark, opacity: canNext ? 1 : 0.4 }}
          >
            <Text className="text-white text-sm font-semibold">{last ? saveLabel : page === PAGES.length - 2 ? 'See my plan' : 'Next'}</Text>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}
