import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUp, Check, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react-native';
import { coachContext, colors, describeCoachAction, parseCoachAction, tint, todayISO } from '@fittrack/shared';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useAdaptiveTargets } from '@/hooks/use-adaptive-targets';
import { answerAction, isFull, isText, isToolUse, sendToCoach, useCoach, withdrawConsent, type ToolUseBlock } from '@/lib/coach';
import PressableScale from './ui/pressable-scale';

const STARTERS = [
  'How is my training going this month?',
  'My shoulder twinges on bench press. What should I swap?',
  'I only have 30 minutes on Wednesday.',
  'Am I eating enough protein for my goal?',
];

/** **bold** inside a line. */
function Inline({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text className="text-[15px]" style={{ color, lineHeight: 22 }}>
      {parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <Text key={i} style={{ fontWeight: '700' }}>{p.slice(2, -2)}</Text> : p))}
    </Text>
  );
}

/** The coach writes short paragraphs and lists; render those, and bold. */
function Rich({ text, color }: { text: string; color: string }) {
  const lines = text.trim().split('\n');
  return (
    <View className="gap-1.5">
      {lines.map((line, i) => {
        const bullet = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
        if (!line.trim()) return <View key={i} style={{ height: 4 }} />;
        return bullet ? (
          <View key={i} className="flex-row gap-2 pl-1">
            <Text style={{ color: colors.brandPrimary, lineHeight: 22 }}>•</Text>
            <View className="flex-1"><Inline text={bullet[1]} color={color} /></View>
          </View>
        ) : (
          <Inline key={i} text={line.replace(/^#+\s*/, '')} color={color} />
        );
      })}
    </View>
  );
}

function Typing() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.stagger(180, dots.map((d) => Animated.sequence([
      Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(d, { toValue: 0.3, duration: 300, useNativeDriver: true }),
    ]))));
    loop.start();
    return () => loop.stop();
  }, [dots]);
  return (
    <View accessibilityLabel="Coach is typing" className="self-start flex-row gap-1.5 px-4 py-3.5 rounded-3xl rounded-bl-md" style={{ backgroundColor: colors.surfaceSolid }}>
      {dots.map((d, i) => <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.textSecondary, opacity: d }} />)}
    </View>
  );
}

/** A proposed change to the plan, to apply or not. */
function ActionCard({ block, live }: { block: ToolUseBlock; live: boolean }) {
  const schedule = useAppStore((s) => s.scheduledWorkouts);
  const status = useCoach((s) => s.actions[block.id]);
  const action = parseCoachAction(block.name, block.input);
  const title = action ? describeCoachAction(action, schedule) : "A change the app couldn't read";
  const reason = action?.reason;
  return (
    <View className="rounded-2xl p-3.5 gap-2 border" style={{ borderColor: tint(0.4), backgroundColor: tint(0.08) }} accessibilityLabel={`Proposed change: ${title}`}>
      <Text className="text-[11px] font-bold uppercase" style={{ color: colors.brandPrimary, letterSpacing: 1 }}>Change to your plan</Text>
      <Text className="text-sm font-semibold" style={{ color: colors.textPrimary }}>{title}</Text>
      {reason ? <Text className="text-xs" style={{ color: colors.textSecondary }}>{reason}</Text> : null}
      {status ? (
        <View className="flex-row items-center gap-1.5">
          {status.state === 'applied' && <Check size={14} color={colors.statusGood} />}
          <Text className="text-xs font-medium" style={{ color: status.state === 'applied' ? colors.statusGood : colors.textMuted }}>
            {status.state === 'applied' ? 'Applied to your plan' : status.state === 'declined' ? 'Not applied' : status.note}
          </Text>
        </View>
      ) : live && action ? (
        <View className="flex-row gap-2 mt-1">
          <PressableScale hapticStyle="success" accessibilityRole="button" accessibilityLabel={`Apply: ${title}`} onPress={() => answerAction(block, true)}
            className="flex-1 items-center py-2.5 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
            <Text className="text-sm font-semibold text-white">Apply</Text>
          </PressableScale>
          <PressableScale accessibilityRole="button" accessibilityLabel={`Decline: ${title}`} onPress={() => answerAction(block, false)}
            className="flex-1 items-center py-2.5 rounded-full border" style={{ borderColor: colors.gridline }}>
            <Text className="text-sm" style={{ color: colors.textSecondary }}>No thanks</Text>
          </PressableScale>
        </View>
      ) : null}
    </View>
  );
}

const SHARED = [
  'What you type to the coach',
  'Your profile: age, sex, height, weight, goal, diet, allergies and what you wrote about your goals',
  'Your targets, your plan, and the last two weeks of workouts and how they felt',
  'Recent food totals, sleep, steps and weight, including any from Apple Health or Health Connect',
];

/** Before anything is sent: what goes, to whom, and a clear yes or no. */
function Consent({ onDecline }: { onDecline: () => void }) {
  return (
    <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 14 }}>
      <View className="w-12 h-12 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.16) }}>
        <ShieldCheck size={24} color={colors.brandPrimary} />
      </View>
      <Text className="text-2xl font-bold" style={{ color: colors.textPrimary }}>Share your data with the AI coach?</Text>
      <Text className="text-[15px]" style={{ color: colors.textSecondary, lineHeight: 22 }}>
        The coach is an AI run by Anthropic, an outside company. To answer you, the app sends Anthropic:
      </Text>
      <View className="gap-2">
        {SHARED.map((s) => (
          <View key={s} className="flex-row gap-2">
            <Text style={{ color: colors.brandPrimary, lineHeight: 22 }}>•</Text>
            <Text className="flex-1 text-[15px]" style={{ color: colors.textPrimary, lineHeight: 22 }}>{s}</Text>
          </View>
        ))}
      </View>
      <Text className="text-[15px]" style={{ color: colors.textSecondary, lineHeight: 22 }}>
        The app doesn't add your name, email or account. It's only sent when you message the coach, and you can stop at any time from the chat. Everything else in the app works without it.
      </Text>
      <PressableScale hapticStyle="success" accessibilityRole="button" onPress={() => useCoach.setState({ consented: true })}
        className="items-center py-3.5 rounded-full mt-2" style={{ backgroundColor: colors.brandPrimaryDark }}>
        <Text className="text-base font-semibold text-white">Agree and start</Text>
      </PressableScale>
      <PressableScale accessibilityRole="button" onPress={onDecline} className="items-center py-3.5 rounded-full border" style={{ borderColor: colors.gridline }}>
        <Text className="text-base" style={{ color: colors.textSecondary }}>Not now</Text>
      </PressableScale>
    </ScrollView>
  );
}

/**
 * The AI coach: a chat that knows the person's plan, training, food, sleep and weight, and can
 * propose changes to the plan that they apply with a tap.
 */
export default function CoachChat({ onClose }: { onClose: () => void }) {
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const { turns, remaining, userId: owner, consented, reset } = useCoach();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [tooLong, setTooLong] = useState(false);
  // Full by count, or the server said so (a few very long messages can fill it sooner).
  const full = !sending && (tooLong || isFull(turns));
  const scroll = useRef<ScrollView>(null);

  // A conversation belongs to one account.
  useEffect(() => {
    if (owner !== userId) reset(userId);
  }, [owner, userId, reset]);

  const profile = useAppStore((s) => s.profile)!;
  const schedule = useAppStore((s) => s.scheduledWorkouts);
  const workouts = useAppStore((s) => s.workoutLogs);
  const food = useAppStore((s) => s.foodEntries);
  const sleep = useAppStore((s) => s.sleepHistory);
  const steps = useAppStore((s) => s.stepsHistory);
  const weights = useAppStore((s) => s.weightHistory);
  const { targets } = useAdaptiveTargets(profile);
  const context = useMemo(
    () => coachContext({ today: todayISO(), profile, targets, schedule, workouts, food, sleep, steps, weights }),
    [profile, targets, schedule, workouts, food, sleep, steps, weights],
  );

  async function send(text: string) {
    const t = text.trim();
    if (!t || sending) return;
    setDraft('');
    setProblem(null);
    setSending(true);
    const result = await sendToCoach(t, context);
    setSending(false);
    if (!result.ok) {
      if (result.full) setTooLong(true);
      else setProblem(result.message);
      setDraft(t);
    }
  }

  function startOver() {
    setProblem(null);
    setTooLong(false);
    reset(userId);
  }

  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
  }, [turns.length, sending]);

  const lastIndex = turns.length - 1;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1" style={{ backgroundColor: colors.background }}>
        <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16 }}>
          <View className="flex-row items-center gap-3">
            <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
              <Sparkles size={20} color="#fff" />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold text-white">Your coach</Text>
              <Text className="text-xs text-white/85">{remaining !== null ? `${remaining} messages left this month` : 'Knows your plan, training and food'}</Text>
            </View>
            {turns.length > 0 && (
              <PressableScale accessibilityRole="button" accessibilityLabel="New conversation" onPress={startOver} className="p-2">
                <RotateCcw size={19} color="#fff" />
              </PressableScale>
            )}
            <PressableScale accessibilityRole="button" accessibilityLabel="Close coach" onPress={onClose} className="p-2 -mr-2">
              <X size={22} color="#fff" />
            </PressableScale>
          </View>
        </LinearGradient>

        {!consented || owner !== userId ? <Consent onDecline={onClose} /> : (
        <>
        <ScrollView ref={scroll} className="flex-1" contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
          {turns.length === 0 && (
            <View className="gap-3 pt-4">
              <Text className="text-2xl font-bold" style={{ color: colors.textPrimary }}>Hi {profile.name.split(' ')[0]} 👋</Text>
              <Text className="text-[15px]" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                Ask me anything about your training, food or recovery. I can see your plan and how your sessions have gone, and I can change your plan when you want me to.
              </Text>
              <View className="gap-2 mt-2">
                {STARTERS.map((s) => (
                  <PressableScale key={s} accessibilityRole="button" onPress={() => send(s)} className="px-4 py-3 rounded-2xl border" style={{ borderColor: colors.gridline, backgroundColor: colors.surfaceSolid }}>
                    <Text className="text-sm" style={{ color: colors.textPrimary }}>{s}</Text>
                  </PressableScale>
                ))}
              </View>
            </View>
          )}
          {turns.map((turn, i) => {
            if (turn.role === 'user') {
              const said = turn.content.filter(isText).filter((b) => !b.text.startsWith('<app_data>')).map((b) => b.text).join('\n');
              if (!said) return null;
              return (
                <View key={i} className="self-end px-4 py-2.5 rounded-3xl rounded-br-md" style={{ backgroundColor: colors.brandPrimaryDark, maxWidth: '85%' }}>
                  <Text className="text-[15px] text-white" style={{ lineHeight: 22 }}>{said}</Text>
                </View>
              );
            }
            const text = turn.content.filter(isText).map((b) => b.text).join('\n\n');
            const calls = turn.content.filter(isToolUse);
            return (
              <View key={i} className="self-start gap-2" style={{ maxWidth: '92%' }} accessibilityLabel="Coach message">
                {text ? (
                  <View className="px-4 py-3 rounded-3xl rounded-bl-md" style={{ backgroundColor: colors.surfaceSolid }}>
                    <Rich text={text} color={colors.textPrimary} />
                  </View>
                ) : null}
                {calls.map((c) => <ActionCard key={c.id} block={c} live={i === lastIndex} />)}
              </View>
            );
          })}
          {sending && <Typing />}
          {problem && <Text accessibilityLabel="Coach problem" className="text-sm text-center" style={{ color: colors.statusWarning }}>{problem}</Text>}
        </ScrollView>

        <View className="px-3 pt-2 pb-7 gap-1.5" style={{ borderTopWidth: 1, borderColor: colors.gridline }}>
          {full ? (
            <View className="items-center gap-2.5 py-1" accessibilityLabel="Chat full">
              <Text className="text-sm text-center" style={{ color: colors.textSecondary }}>
                This chat is full. Start a new one to carry on{draft.trim() ? ' — your message comes with you' : ''}.
              </Text>
              <PressableScale accessibilityRole="button" onPress={startOver} className="self-stretch items-center py-3 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}>
                <Text className="text-sm font-semibold text-white">Start a new chat</Text>
              </PressableScale>
            </View>
          ) : (
          <View className="flex-row items-end gap-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask your coach…"
              placeholderTextColor={colors.textMuted}
              multiline
              accessibilityLabel="Message to coach"
              className="flex-1 px-4 py-3 rounded-3xl text-[15px]"
              style={{ backgroundColor: colors.surfaceSolid, color: colors.textPrimary, maxHeight: 120 }}
            />
            <PressableScale accessibilityRole="button" accessibilityLabel="Send to coach" onPress={() => send(draft)} disabled={!draft.trim() || sending}
              className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: colors.brandPrimaryDark, opacity: !draft.trim() || sending ? 0.4 : 1 }}>
              <ArrowUp size={20} color="#fff" />
            </PressableScale>
          </View>
          )}
          <Text className="text-[11px] text-center" style={{ color: colors.textMuted }}>AI coach — it can make mistakes, and it isn't medical advice.</Text>
          <PressableScale accessibilityRole="button" onPress={() => { withdrawConsent(); startOver(); }} className="self-center py-1">
            <Text className="text-[11px] underline" style={{ color: colors.textMuted }}>Stop sharing my data</Text>
          </PressableScale>
        </View>
        </>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}
