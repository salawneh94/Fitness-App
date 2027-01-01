import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Share2, X } from 'lucide-react-native';
import type { MonthlyWrapped, UnitSystem } from '@fittrack/shared';
import { FEELS, displayWeight, parseISODate, weightUnitLabel } from '@fittrack/shared';
import CountUp from './ui/count-up';
import { BodyFigures } from './muscle-map';
import PressableScale from './ui/pressable-scale';
import { shareView } from '@/lib/share-card';

/** How long a slide stays up before moving on by itself. */
const SLIDE_MS = 6500;

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
  }, []);
  return reduce;
}

/** Fades and floats a piece of a slide into place, after `delay`. */
function Rise({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: object }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/** Big soft circles drifting behind the slide. */
function Blobs({ tint }: { tint: string }) {
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const anims = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduce) return;
    const loops = anims.map((a, i) =>
      Animated.loop(Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 5000 + i * 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(a, { toValue: 0, duration: 5000 + i * 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims, reduce]);
  const spots = [
    { size: width * 0.9, x: -width * 0.35, y: -height * 0.08, dx: 40, dy: 30 },
    { size: width * 0.7, x: width * 0.55, y: height * 0.3, dx: -50, dy: 40 },
    { size: width * 0.8, x: -width * 0.2, y: height * 0.68, dx: 30, dy: -40 },
  ];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {spots.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: s.x, top: s.y, width: s.size, height: s.size, borderRadius: s.size / 2,
            backgroundColor: tint, opacity: 0.18,
            transform: [
              { translateX: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, s.dx] }) },
              { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, s.dy] }) },
              { scale: anims[i].interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** A bar that grows to its width. */
function GrowBar({ fraction, color, delay = 0, height = 14 }: { fraction: number; color: string; delay?: number; height?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0.04, Math.min(1, fraction)), duration: 1100, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, fraction, delay]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** Pops in with a bounce. */
function Pop({ delay = 0, children }: { delay?: number; children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true })]).start();
  }, [v, delay]);
  return <Animated.View style={{ opacity: v, transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** The month as a grid of days, the trained ones lit up one after another. */
function MonthDots({ month, trained }: { month: string; trained: Set<string> }) {
  const first = parseISODate(`${month}-01`);
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  let lit = 0;
  return (
    <View className="flex-row flex-wrap" style={{ width: 7 * 38 }}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
        <Text key={`h${i}`} className="text-[11px] font-semibold text-center text-white/60" style={{ width: 38, marginBottom: 6 }}>{d}</Text>
      ))}
      {cells.map((iso, i) => (
        <View key={i} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
          {iso && (trained.has(iso) ? (
            <Pop delay={600 + lit++ * 70}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#fff', shadowOpacity: 0.8, shadowRadius: 8 }}>
                <Text className="text-[11px] font-bold" style={{ color: '#4338CA' }}>{Number(iso.slice(8))}</Text>
              </View>
            </Pop>
          ) : (
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Text className="text-[11px] text-white/50">{Number(iso.slice(8))}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const Kicker = ({ children }: { children: ReactNode }) => (
  <Text className="text-sm font-bold uppercase text-white/80" style={{ letterSpacing: 2 }}>{children}</Text>
);
const Huge = ({ children, label }: { children: ReactNode; label?: string }) => (
  <Text accessibilityLabel={label} className="text-white" style={{ fontSize: 96, lineHeight: 104, fontWeight: '900', letterSpacing: -3, fontVariant: ['tabular-nums'] }}>{children}</Text>
);
const Big = ({ children, accessibilityLabel }: { children: ReactNode; accessibilityLabel?: string }) => (
  <Text accessibilityLabel={accessibilityLabel} className="text-white" style={{ fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5 }}>{children}</Text>
);
const Body = ({ children }: { children: ReactNode }) => <Text className="text-lg text-white/85" style={{ lineHeight: 26 }}>{children}</Text>;

interface Slide {
  key: string;
  title: string;
  colors: [string, string, ...string[]];
  blob: string;
  render: () => ReactNode;
}

/**
 * A month of training as a story: one slide per highlight, full-screen and moving on by itself —
 * tap the right side for the next, the left for the last, hold to pause. Ends with a card to share.
 */
export default function WrappedStory({
  wrapped,
  trainedDays,
  unit,
  name,
  onClose,
}: {
  wrapped: MonthlyWrapped;
  trainedDays: string[];
  unit: UnitSystem;
  name: string;
  onClose: () => void;
}) {
  const w = wrapped;
  const kg = (v: number) => Math.round(displayWeight(v, unit) * 10) / 10;
  const wu = weightUnitLabel(unit);
  const hours = Math.floor(w.minutes / 60);
  const mins = w.minutes % 60;
  const card = useRef<View>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = [];
    s.push({
      key: 'intro', title: `${w.monthName} Wrapped`, colors: ['#7C3AED', '#DB2777', '#F59E0B'], blob: '#FDE68A',
      render: () => (
        <View className="gap-5">
          <Rise><Kicker>Locked In · {w.label}</Kicker></Rise>
          <Rise delay={200}><Text className="text-white" style={{ fontSize: 64, lineHeight: 66, fontWeight: '900', letterSpacing: -2 }}>{w.monthName}{'\n'}Wrapped</Text></Rise>
          <Rise delay={500}><Body>{name ? `${name}, here's` : "Here's"} your month in training. Tap to go on.</Body></Rise>
          <Rise delay={800}><Text style={{ fontSize: 64 }}>🎁</Text></Rise>
        </View>
      ),
    });
    s.push({
      key: 'sessions', title: 'Sessions', colors: ['#0EA5E9', '#4F46E5'], blob: '#A5F3FC',
      render: () => (
        <View className="gap-4">
          <Rise><Kicker>You showed up</Kicker></Rise>
          <Rise delay={150}><Huge label={`${w.sessions} sessions`}><CountUp value={w.sessions} duration={1200} /></Huge></Rise>
          <Rise delay={300}><Big>sessions · {hours > 0 ? `${hours} h ` : ''}{mins} min of training</Big></Rise>
          <Rise delay={450}><MonthDots month={w.month} trained={new Set(trainedDays)} /></Rise>
          {w.favouriteDay && <Rise delay={700}><Body>{w.favouriteDay}s were your day.</Body></Rise>}
        </View>
      ),
    });
    s.push({
      key: 'rhythm', title: 'Consistency', colors: ['#F97316', '#E11D48'], blob: '#FED7AA',
      render: () => (
        <View className="gap-5">
          <Rise><Kicker>Your rhythm</Kicker></Rise>
          <Rise delay={150}><Huge label={`Longest streak ${w.longestStreakDays} days`}><CountUp value={w.longestStreakDays} duration={900} /><Text style={{ fontSize: 40 }}> days</Text></Huge></Rise>
          <Rise delay={300}><Big>your longest streak 🔥</Big></Rise>
          <Rise delay={500}>
            <View className="gap-2">
              <Body>Trained in {w.activeWeeks.active} of {w.activeWeeks.of} weeks</Body>
              <View className="flex-row gap-2">
                {w.activeWeeks.trained.map((trained, i) => (
                  <View key={i} className="flex-1" accessibilityLabel={`Week ${i + 1}: ${trained ? 'trained' : 'no sessions'}`}><Pop delay={700 + i * 120}><View style={{ height: 44, borderRadius: 12, backgroundColor: trained ? '#fff' : 'rgba(255,255,255,0.18)' }} /></Pop></View>
                ))}
              </View>
            </View>
          </Rise>
        </View>
      ),
    });
    if (w.volumeKg > 0) {
      s.push({
        key: 'volume', title: 'Weight lifted', colors: ['#059669', '#0891B2'], blob: '#A7F3D0',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>Total lifted</Kicker></Rise>
            <Rise delay={150}>
              <Text accessibilityLabel={`${kg(w.volumeKg)} ${wu} lifted`} className="text-white" style={{ fontSize: 72, lineHeight: 80, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>
                <CountUp value={kg(w.volumeKg)} duration={1600} /><Text style={{ fontSize: 32 }}> {wu}</Text>
              </Text>
            </Rise>
            {w.equivalent && (
              <>
                <Rise delay={500}>
                  <View className="flex-row flex-wrap gap-1">
                    {Array.from({ length: Math.max(1, Math.min(10, Math.round(w.equivalent.count))) }, (_, i) => (
                      <Pop key={i} delay={700 + i * 110}><Text style={{ fontSize: 40 }}>{w.equivalent!.emoji}</Text></Pop>
                    ))}
                  </View>
                </Rise>
                <Rise delay={900}><Big>That's {w.equivalent.text}.</Big></Rise>
              </>
            )}
            {w.vsLastMonth?.volumePct != null && (
              <Rise delay={1200}><Body>{w.vsLastMonth.volumePct >= 0 ? `${w.vsLastMonth.volumePct}% more` : `${-w.vsLastMonth.volumePct}% less`} than last month.</Body></Rise>
            )}
          </View>
        ),
      });
    }
    if (w.topMuscles.length) {
      const top = w.topMuscles[0].percent;
      s.push({
        key: 'muscles', title: 'Muscles', colors: ['#1E1B4B', '#6D28D9'], blob: '#C4B5FD',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>What you built</Kicker></Rise>
            <Rise delay={150}><Big>{w.topMuscles[0].label} took the most work</Big></Rise>
            <Rise delay={300}>
              <BodyFigures shares={w.muscles} background="#3B1C8C" height={190} />
            </Rise>
            {w.topMuscles.map((m, i) => (
              <Rise key={m.muscle} delay={600 + i * 150}>
                <View className="gap-1.5">
                  <View className="flex-row justify-between"><Text className="text-base font-semibold text-white">{m.label}</Text><Text className="text-base font-bold text-white">{m.percent}%</Text></View>
                  <GrowBar fraction={m.percent / top} color="#fff" delay={700 + i * 150} />
                </View>
              </Rise>
            ))}
          </View>
        ),
      });
    }
    if (w.personalBests > 0 || w.biggestGain) {
      s.push({
        key: 'strength', title: 'Strength', colors: ['#F59E0B', '#DC2626'], blob: '#FEF08A',
        render: () => (
          <View className="gap-5">
            <Rise><Kicker>Stronger</Kicker></Rise>
            {w.personalBests > 0 && (
              <Rise delay={150}>
                <Huge label={`${w.personalBests} personal bests`}><CountUp value={w.personalBests} duration={900} /></Huge>
                <Big>personal {w.personalBests === 1 ? 'best' : 'bests'} 🏆</Big>
              </Rise>
            )}
            {w.biggestGain && (
              <Rise delay={500}>
                <View className="gap-3 p-5 rounded-3xl" style={{ backgroundColor: 'rgba(0,0,0,0.18)' }} accessibilityLabel={`Biggest jump: ${w.biggestGain.exerciseName}, ${kg(w.biggestGain.fromKg)} to ${kg(w.biggestGain.toKg)} ${wu}`}>
                  <Text className="text-sm font-bold uppercase text-white/80" style={{ letterSpacing: 1.5 }}>Biggest jump</Text>
                  <Text className="text-2xl font-extrabold text-white">{w.biggestGain.exerciseName}</Text>
                  <View className="gap-2">
                    <Text className="text-sm text-white/80">Before · {kg(w.biggestGain.fromKg)} {wu}</Text>
                    <GrowBar fraction={w.biggestGain.fromKg / w.biggestGain.toKg} color="rgba(255,255,255,0.55)" delay={700} />
                    <Text className="text-sm font-bold text-white">Now · {kg(w.biggestGain.toKg)} {wu}  (+{kg(w.biggestGain.toKg - w.biggestGain.fromKg)})</Text>
                    <GrowBar fraction={1} color="#fff" delay={1000} />
                  </View>
                </View>
              </Rise>
            )}
          </View>
        ),
      });
    }
    if (w.cardio) {
      s.push({
        key: 'cardio', title: 'Cardio', colors: ['#06B6D4', '#2563EB'], blob: '#BAE6FD',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>On the move</Kicker></Rise>
            {w.cardio!.km > 0 ? (
              <Rise delay={150}><Huge label={`${w.cardio!.km} km`}><CountUp value={w.cardio!.km} decimals={1} duration={1300} /><Text style={{ fontSize: 40 }}> km</Text></Huge></Rise>
            ) : (
              <Rise delay={150}><Huge label={`${w.cardio!.minutes} minutes of cardio`}><CountUp value={w.cardio!.minutes} duration={1300} /><Text style={{ fontSize: 40 }}> min</Text></Huge></Rise>
            )}
            <Rise delay={350}><Big>over {w.cardio!.sessions} cardio {w.cardio!.sessions === 1 ? 'session' : 'sessions'} 🏃</Big></Rise>
          </View>
        ),
      });
    }
    if (w.nutrition || w.sleep || w.steps) {
      const tiles = [
        w.nutrition && { emoji: '🥩', value: `${w.nutrition.proteinDays}`, label: `days on protein target, of ${w.nutrition.daysLogged} logged` },
        w.nutrition && { emoji: '🍽️', value: `${w.nutrition.avgCalories.toLocaleString('en-US')}`, label: 'kcal a day on average' },
        w.sleep && { emoji: '😴', value: `${w.sleep.averageHours} h`, label: 'sleep a night on average' },
        w.steps && { emoji: '👟', value: w.steps.dailyAverage.toLocaleString('en-US'), label: `steps a day · best ${w.steps.best.steps.toLocaleString('en-US')}` },
      ].filter(Boolean) as { emoji: string; value: string; label: string }[];
      s.push({
        key: 'recovery', title: 'Fuel and recovery', colors: ['#65A30D', '#047857'], blob: '#D9F99D',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>Fuel & recovery</Kicker></Rise>
            <Rise delay={150}><Big>What kept you going</Big></Rise>
            <View className="flex-row flex-wrap gap-3">
              {tiles.map((t, i) => (
                <View key={t.label} style={{ width: '47%' }}>
                  <Pop delay={350 + i * 160}>
                    <View className="p-4 rounded-3xl gap-1" style={{ backgroundColor: 'rgba(0,0,0,0.18)' }} accessibilityLabel={`${t.value} ${t.label}`}>
                      <Text style={{ fontSize: 30 }}>{t.emoji}</Text>
                      <Text className="text-3xl font-black text-white">{t.value}</Text>
                      <Text className="text-xs text-white/80">{t.label}</Text>
                    </View>
                  </Pop>
                </View>
              ))}
            </View>
          </View>
        ),
      });
    }
    if (w.feel) {
      const face = FEELS.reduce((a, b) => (Math.abs(b.value - w.feel!.average) < Math.abs(a.value - w.feel!.average) ? b : a));
      s.push({
        key: 'feel', title: 'How it felt', colors: ['#DB2777', '#7C3AED'], blob: '#FBCFE8',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>How it felt</Kicker></Rise>
            <Pop delay={200}><Text style={{ fontSize: 110 }}>{face.emoji}</Text></Pop>
            <Rise delay={500}><Big accessibilityLabel={`Average feel ${w.feel!.average} of 5`}>{face.label}, on average: {w.feel!.average} out of 5</Big></Rise>
            {w.feel!.pattern && <Rise delay={800}><Body>{w.feel!.pattern}</Body></Rise>}
          </View>
        ),
      });
    }
    if (w.weight && w.weight.changeKg !== 0) {
      s.push({
        key: 'body', title: 'Body', colors: ['#0D9488', '#155E75'], blob: '#99F6E4',
        render: () => (
          <View className="gap-4">
            <Rise><Kicker>Your body</Kicker></Rise>
            <Rise delay={150}>
              <Huge label={`Weight change ${w.weight!.changeKg} kg`}>{w.weight!.changeKg > 0 ? '+' : '−'}<CountUp value={Math.abs(kg(w.weight!.changeKg))} decimals={1} duration={1200} /><Text style={{ fontSize: 40 }}> {wu}</Text></Huge>
            </Rise>
            <Rise delay={400}><Big>{kg(w.weight!.startKg)} → {kg(w.weight!.endKg)} {wu} this month</Big></Rise>
          </View>
        ),
      });
    }
    s.push({
      key: 'persona', title: 'Your persona', colors: ['#111827', '#6D28D9', '#DB2777'], blob: '#F0ABFC',
      render: () => (
        <View className="gap-4 items-center">
          <Rise><Kicker>This month you were</Kicker></Rise>
          <Pop delay={400}><Text style={{ fontSize: 120 }}>{w.persona.emoji}</Text></Pop>
          <Rise delay={800}><Text accessibilityLabel={`Persona: ${w.persona.title}`} className="text-white text-center" style={{ fontSize: 48, lineHeight: 52, fontWeight: '900', letterSpacing: -1.5 }}>{w.persona.title}</Text></Rise>
          <Rise delay={1100}><Text className="text-lg text-white/85 text-center" style={{ lineHeight: 26 }}>{w.persona.line}</Text></Rise>
        </View>
      ),
    });
    s.push({
      key: 'summary', title: 'Summary', colors: ['#0B1020', '#1E1B4B'], blob: '#818CF8',
      render: () => (
        <View className="gap-4 items-center">
          <View ref={card} collapsable={false} className="w-full rounded-[32px] overflow-hidden" style={{ maxWidth: 360 }} accessibilityLabel="Wrapped card">
            <LinearGradient colors={['#7C3AED', '#DB2777', '#F59E0B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, gap: 16 }}>
              <View className="flex-row justify-between items-center">
                <Text className="text-xs font-extrabold text-white" style={{ letterSpacing: 2 }}>LOCKED IN</Text>
                <Text className="text-xs font-bold text-white/90">{w.label.toUpperCase()}</Text>
              </View>
              <View className="flex-row items-center gap-3">
                <Text style={{ fontSize: 44 }}>{w.persona.emoji}</Text>
                <View className="flex-1"><Text className="text-xs font-bold uppercase text-white/80" style={{ letterSpacing: 1.5 }}>Wrapped</Text><Text className="text-2xl font-black text-white">{w.persona.title}</Text></View>
              </View>
              <View className="flex-row flex-wrap" style={{ rowGap: 14 }}>
                {[
                  { v: `${w.sessions}`, l: 'sessions' },
                  { v: hours > 0 ? `${hours}h${mins ? ` ${mins}m` : ''}` : `${mins}m`, l: 'training' },
                  ...(w.volumeKg > 0 ? [{ v: kg(w.volumeKg) >= 10000 ? `${Math.round(kg(w.volumeKg) / 100) / 10}k` : `${kg(w.volumeKg)}`, l: `${wu} lifted` }] : []),
                  { v: `${w.personalBests}`, l: w.personalBests === 1 ? 'personal best' : 'personal bests' },
                  { v: `${w.longestStreakDays}d`, l: 'best streak' },
                  ...(w.cardio?.km ? [{ v: `${w.cardio.km}`, l: 'km of cardio' }] : w.topMuscles[0] ? [{ v: w.topMuscles[0].label, l: 'top muscle' }] : []),
                ].map((x) => (
                  <View key={x.l} style={{ width: '33%' }}>
                    <Text className="text-xl font-black text-white" numberOfLines={1} adjustsFontSizeToFit>{x.v}</Text>
                    <Text className="text-[11px] text-white/85">{x.l}</Text>
                  </View>
                ))}
              </View>
              {w.equivalent && <Text className="text-sm font-semibold text-white">{w.equivalent.emoji} That's {w.equivalent.text}</Text>}
            </LinearGradient>
          </View>
          <PressableScale hapticStyle="success" accessibilityRole="button" accessibilityLabel="Share Wrapped"
            onPress={async () => {
              const out = await shareView(card, `locked-in-wrapped-${w.month}`);
              setShareNote(out === 'downloaded' ? 'Saved as an image.' : out === 'failed' || out === 'unavailable' ? "Couldn't create the image." : null);
            }}
            className="flex-row items-center gap-2 px-6 py-3.5 rounded-full" style={{ backgroundColor: '#fff' }}>
            <Share2 size={18} color="#111827" />
            <Text className="text-base font-bold" style={{ color: '#111827' }}>Share your month</Text>
          </PressableScale>
          {shareNote && <Text className="text-xs text-white/70">{shareNote}</Text>}
        </View>
      ),
    });
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, trainedDays, unit, name, shareNote]);

  const [index, setIndex] = useState(0);
  const slide = slides[Math.min(index, slides.length - 1)];
  const isLast = index >= slides.length - 1;
  const progress = useRef(new Animated.Value(0)).current;
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);
  const { width } = useWindowDimensions();

  // Each slide fills its bar over SLIDE_MS and then moves on; the last one stays.
  const done = useRef(0);
  useEffect(() => {
    const id = progress.addListener(({ value }) => (done.current = value));
    return () => progress.removeListener(id);
  }, [progress]);
  useEffect(() => {
    progress.setValue(0);
    done.current = 0;
  }, [index, progress]);
  useEffect(() => {
    if (paused || isLast) return;
    // Resuming after a hold carries on from where the bar was.
    const anim = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS * (1 - done.current), easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => finished && setIndex((i) => Math.min(slides.length - 1, i + 1)));
    return () => anim.stop();
  }, [index, paused, isLast, progress, slides.length]);

  const go = (d: number) => setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + d)));

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <LinearGradient key={slide.key} colors={slide.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
        <Blobs tint={slide.blob} />
        <Pressable
          style={{ flex: 1 }}
          accessible={false}
          onPressIn={() => { pressedAt.current = Date.now(); setPaused(true); }}
          onPressOut={() => setPaused(false)}
          onPress={(e) => {
            if (Date.now() - pressedAt.current > 300) return; // a hold pauses; it isn't a tap
            const x = Platform.OS === 'web' ? (e.nativeEvent as unknown as { pageX: number }).pageX : e.nativeEvent.locationX;
            go(x < width / 3 ? -1 : 1);
          }}
        >
          <View className="flex-row gap-1.5 px-4 pt-12">
            {slides.map((s, i) => (
              <View key={s.key} className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}>
                {i < index ? (
                  <View className="h-full bg-white" />
                ) : i === index ? (
                  <Animated.View className="h-full bg-white" style={{ width: isLast ? '100%' : progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
                ) : null}
              </View>
            ))}
          </View>
          <View className="flex-row items-center justify-between px-4 pt-3">
            <Text className="text-xs font-bold text-white/80" style={{ letterSpacing: 1.5 }}>{w.label.toUpperCase()}</Text>
            <PressableScale accessibilityRole="button" accessibilityLabel="Close Wrapped" onPress={onClose} className="p-2 -mr-2">
              <X size={22} color="#fff" />
            </PressableScale>
          </View>
          <View key={slide.key} className="flex-1 justify-center px-7 pb-16" accessibilityLabel={`Wrapped slide: ${slide.title}`}>
            {slide.render()}
          </View>
        </Pressable>
        {/* Explicit buttons too, for screen readers and anyone who'd rather not guess where to tap. */}
        <View className="absolute bottom-6 left-0 right-0 flex-row justify-between px-5" pointerEvents="box-none">
          <PressableScale accessibilityRole="button" accessibilityLabel="Previous slide" onPress={() => go(-1)} className="px-3 py-2" style={{ opacity: index === 0 ? 0 : 0.7 }} disabled={index === 0}>
            <Text className="text-sm font-semibold text-white">‹ Back</Text>
          </PressableScale>
          {!isLast && (
            <PressableScale accessibilityRole="button" accessibilityLabel="Next slide" onPress={() => go(1)} className="px-3 py-2" style={{ opacity: 0.7 }}>
              <Text className="text-sm font-semibold text-white">Next ›</Text>
            </PressableScale>
          )}
        </View>
      </LinearGradient>
    </Modal>
  );
}
