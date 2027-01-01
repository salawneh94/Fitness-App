import { useEffect, useRef, useState } from 'react';
import { Award, ChevronRight, Share2, X } from 'lucide-react-native';
import { Modal, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Achievement } from '@fittrack/shared';
import { ACHIEVEMENT_GROUPS, colors, nextUp, parseISODate, tint } from '@fittrack/shared';
import { useAchievements } from '@/hooks/use-achievements';
import { markBadgesSeen, useBadgesSeen } from '@/lib/badges-seen';
import { useAuthStore } from '@/store/useAuthStore';
import { shareView } from '@/lib/share-card';
import Card from './ui/card';
import Confetti from './confetti';
import { LogoSignature } from './ui/logo';
import PressableScale from './ui/pressable-scale';

const GOLD = ['#fde68a', '#f59e0b', '#b45309'] as const;
const earnedText = (iso: string) => `Earned ${parseISODate(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`;

/** The medal: gold when earned, a faded outline while it isn't. */
function Medal({ a, size }: { a: Achievement; size: number }) {
  const emoji = <Text style={{ fontSize: size * 0.44, opacity: a.earnedOn ? 1 : 0.35 }}>{a.emoji}</Text>;
  const ring = { width: size, height: size, borderRadius: size / 2, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (!a.earnedOn) return <View style={[ring, { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.gridline }]}>{emoji}</View>;
  return (
    <LinearGradient colors={GOLD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ring}>
      <View style={{ width: size * 0.84, height: size * 0.84, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSolid }}>{emoji}</View>
    </LinearGradient>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <View className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.gridline }}>
      <View className="h-full rounded-full" style={{ width: `${Math.max(value > 0 ? 4 : 0, value * 100)}%`, backgroundColor: colors.brandPrimary }} />
    </View>
  );
}

const a11y = (a: Achievement) => `${a.title}: ${a.earnedOn ? earnedText(a.earnedOn).toLowerCase() : a.progressText}`;

/** One badge, full size: when it was earned, or how far there is to go. An earned one can be shared. */
export function BadgeModal({ badge: a, fresh = false, onClose }: { badge: Achievement; fresh?: boolean; onClose: () => void }) {
  const card = useRef<View>(null);
  const [note, setNote] = useState<string | null>(null);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center p-5" style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}>
        {fresh && <Confetti />}
        <View className="w-full gap-3" style={{ maxWidth: 360 }}>
          <View ref={card} collapsable={false} className="rounded-3xl items-center gap-3 px-6 py-8" style={{ backgroundColor: colors.surfaceSolid }} accessibilityLabel={`Badge: ${a11y(a)}`}>
            {fresh && <Text className="text-xs font-extrabold" style={{ color: '#f59e0b', letterSpacing: 2 }}>NEW BADGE</Text>}
            <Medal a={a} size={124} />
            <Text className="text-2xl font-extrabold text-center" style={{ color: colors.textPrimary }}>{a.title}</Text>
            <Text className="text-[15px] text-center" style={{ color: colors.textSecondary, lineHeight: 22 }}>{a.how}</Text>
            {a.earnedOn ? (
              <>
                <Text className="text-sm font-semibold" style={{ color: '#f59e0b' }}>{earnedText(a.earnedOn)}</Text>
                <View className="mt-2"><LogoSignature white={false} color={colors.textMuted} /></View>
              </>
            ) : (
              <View className="self-stretch gap-1.5 mt-1">
                <Bar value={a.progress} />
                <Text className="text-sm text-center" style={{ color: colors.textMuted }}>{a.progressText}</Text>
              </View>
            )}
          </View>
          {a.earnedOn && (
            <PressableScale hapticStyle="success" accessibilityRole="button" className="flex-row items-center justify-center gap-2 py-3.5 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark }}
              onPress={async () => {
                const out = await shareView(card, `locked-in-${a.id.replace(/[^a-z0-9]+/g, '-')}`);
                setNote(out === 'downloaded' ? 'Saved as an image.' : out === 'shared' ? null : "Couldn't create the image on this device.");
              }}>
              <Share2 size={16} color="white" />
              <Text className="text-sm font-semibold text-white">Share badge</Text>
            </PressableScale>
          )}
          {note && <Text className="text-xs text-center text-white/70">{note}</Text>}
          <PressableScale accessibilityRole="button" accessibilityLabel="Close badge" onPress={onClose} className="items-center py-3">
            <Text className="text-sm text-white/80">Close</Text>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}

function AllBadges({ all, onClose }: { all: Achievement[]; onClose: () => void }) {
  const [open, setOpen] = useState<Achievement | null>(null);
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <View className="flex-row items-center justify-between px-5 pt-5 pb-3">
          <View>
            <Text className="text-xl font-bold" style={{ color: colors.textPrimary }} accessibilityRole="header">All badges</Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>{all.filter((a) => a.earnedOn).length} of {all.length} earned</Text>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Close badges" onPress={onClose} className="p-1">
            <X size={20} color={colors.textPrimary} />
          </PressableScale>
        </View>
        <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: 60, gap: 20 }}>
          {ACHIEVEMENT_GROUPS.map((g) => (
            <View key={g.id} className="gap-3">
              <Text className="text-xs font-semibold uppercase tracking-wide px-1" style={{ color: colors.textMuted }}>{g.label}</Text>
              <View className="flex-row flex-wrap" style={{ rowGap: 16 }}>
                {all.filter((a) => a.group === g.id).map((a) => (
                  <PressableScale key={a.id} hapticStyle="selection" accessibilityRole="button" accessibilityLabel={a11y(a)} onPress={() => setOpen(a)}
                    className="items-center gap-1.5 px-1" style={{ width: '33.33%' }}>
                    <Medal a={a} size={68} />
                    <Text className="text-xs font-medium text-center" numberOfLines={2} style={{ color: a.earnedOn ? colors.textPrimary : colors.textMuted }}>{a.title}</Text>
                    {!a.earnedOn && a.progress > 0 && <View style={{ width: 56 }}><Bar value={a.progress} /></View>}
                  </PressableScale>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
        {open && <BadgeModal badge={open} onClose={() => setOpen(null)} />}
      </View>
    </Modal>
  );
}

/** Progress: the latest badges, what's nearly there, and the way to all of them. */
export function AchievementsCard() {
  const all = useAchievements();
  const [browsing, setBrowsing] = useState(false);
  const [open, setOpen] = useState<Achievement | null>(null);
  const earned = all.filter((a) => a.earnedOn).sort((a, b) => b.earnedOn!.localeCompare(a.earnedOn!));
  const next = nextUp(all);
  return (
    <Card title="Badges">
      <View className="gap-4">
        {earned.length > 0 ? (
          <View className="flex-row justify-between">
            {[...earned.slice(0, 4), ...Array(Math.max(0, 4 - earned.length)).fill(null)].map((a: Achievement | null, i) =>
              a ? (
                <PressableScale key={a.id} hapticStyle="selection" accessibilityRole="button" accessibilityLabel={a11y(a)} onPress={() => setOpen(a)} className="items-center gap-1.5" style={{ width: '24%' }}>
                  <Medal a={a} size={58} />
                  <Text className="text-[11px] font-medium text-center" numberOfLines={2} style={{ color: colors.textPrimary }}>{a.title}</Text>
                </PressableScale>
              ) : (
                <View key={`empty${i}`} style={{ width: '24%' }} />
              ),
            )}
          </View>
        ) : (
          <Text className="text-sm" style={{ color: colors.textSecondary }}>Your first badge is one workout away.</Text>
        )}
        {next.length > 0 && (
          <View className="gap-3">
            <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.textMuted }}>Nearly there</Text>
            {next.map((a) => (
              <PressableScale key={a.id} hapticStyle="selection" accessibilityRole="button" accessibilityLabel={`Nearly there: ${a11y(a)}`} onPress={() => setOpen(a)} className="flex-row items-center gap-3">
                <Medal a={a} size={38} />
                <View className="flex-1 gap-1">
                  <View className="flex-row justify-between gap-2">
                    <Text className="text-sm font-medium shrink" numberOfLines={1} style={{ color: colors.textPrimary }}>{a.title}</Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>{a.progressText}</Text>
                  </View>
                  <Bar value={a.progress} />
                </View>
              </PressableScale>
            ))}
          </View>
        )}
        <PressableScale hapticStyle="selection" accessibilityRole="button" accessibilityLabel="See all badges" onPress={() => setBrowsing(true)} className="flex-row items-center justify-between pt-1">
          <Text className="text-sm font-semibold" style={{ color: colors.brandPrimary }}>See all badges</Text>
          <View className="flex-row items-center gap-1">
            <Text className="text-xs" style={{ color: colors.textMuted }}>{earned.length} of {all.length}</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </View>
        </PressableScale>
      </View>
      {browsing && <AllBadges all={all} onClose={() => setBrowsing(false)} />}
      {open && <BadgeModal badge={open} onClose={() => setOpen(null)} />}
    </Card>
  );
}

/**
 * "New badge" at the top of whatever screen is showing, until it's opened or dismissed. A banner
 * and not a pop-up: badges are usually earned as another sheet is closing (saving a workout,
 * adding food), and iOS drops a pop-up opened at that moment. Under a sheet, this simply waits.
 */
export function NewBadgeBanner() {
  const all = useAchievements();
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const { userId: owner, seen } = useBadgesSeen();
  const [hydrated, setHydrated] = useState(useBadgesSeen.persist.hasHydrated());
  const [open, setOpen] = useState<Achievement | null>(null);
  useEffect(() => useBadgesSeen.persist.onFinishHydration(() => setHydrated(true)), []);

  const earned = all.filter((a) => a.earnedOn);
  useEffect(() => {
    if (hydrated && userId && owner !== userId) useBadgesSeen.setState({ userId, seen: earned.map((a) => a.id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, userId, owner]);

  const fresh = hydrated && owner === userId ? earned.filter((a) => !seen.includes(a.id)) : [];
  const first = fresh[0];
  const dismiss = () => markBadgesSeen(fresh.map((a) => a.id));
  return (
    <>
      {first && !open && (
        <View className="absolute left-3 right-3" style={{ top: 54, zIndex: 50 }}>
          <View className="flex-row items-center rounded-2xl border" style={{ backgroundColor: colors.surfaceSolid, borderColor: '#f59e0b', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 }}>
            <PressableScale hapticStyle="success" accessibilityRole="button" accessibilityLabel={`New badge: ${first.title}`}
              onPress={() => { markBadgesSeen([first.id]); setOpen(first); }} className="flex-1 flex-row items-center gap-3 p-3">
              <Medal a={first} size={44} />
              <View className="flex-1">
                <Text className="text-xs font-bold" style={{ color: '#f59e0b' }}>{fresh.length > 1 ? `${fresh.length} new badges` : 'New badge'}</Text>
                <Text className="text-base font-bold" numberOfLines={1} style={{ color: colors.textPrimary }}>{first.title}</Text>
              </View>
              <Award size={18} color="#f59e0b" />
            </PressableScale>
            <PressableScale accessibilityRole="button" accessibilityLabel="Dismiss new badge" onPress={dismiss} className="p-3.5" style={{ borderLeftWidth: 1, borderColor: tint(0.15, '#f59e0b') }}>
              <X size={16} color={colors.textMuted} />
            </PressableScale>
          </View>
        </View>
      )}
      {open && <BadgeModal badge={open} fresh onClose={() => setOpen(null)} />}
    </>
  );
}
