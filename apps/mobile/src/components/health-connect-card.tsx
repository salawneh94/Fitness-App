import { useEffect, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { Footprints, HeartPulse, Moon, RefreshCw, Scale, Settings2, Timer } from 'lucide-react-native';
import { colors, tint } from '@fittrack/shared';
import Card from './ui/card';
import PressableScale from './ui/pressable-scale';
import { getHealthProvider } from '@/lib/health/provider';
import { AUTO_SYNC_MS, syncHealth, useHealthLink } from '@/lib/health/sync';

/** The health apps' own red. */
const HEART = '#FF2D55';

const READS = [
  { icon: Footprints, label: 'Steps' },
  { icon: Moon, label: 'Sleep' },
  { icon: Scale, label: 'Body weight' },
  { icon: Timer, label: 'Runs, walks, rides, swims' },
];

function ago(iso: string): string {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

/**
 * Profile → Apple Health / Health Connect: connect once, and steps, sleep, weight and cardio from
 * the phone or a watch come in by themselves — on connecting, on "Sync now", and when the app
 * comes back to the foreground. Read only: nothing is written to the health store.
 */
export default function HealthConnectCard() {
  const provider = getHealthProvider();
  const { connected, lastSyncAt, lastResult, set } = useHealthLink();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!provider) return null;
  const name = provider.name;

  async function connect() {
    setBusy(true);
    setNote(null);
    try {
      if (!(await provider!.isAvailable())) {
        setNote(Platform.OS === 'android' ? 'Health Connect isn’t installed on this phone. Get it from the Play Store, then try again.' : `${name} isn’t available on this device.`);
        return;
      }
      if (!(await provider!.requestAccess())) {
        setNote(`Access wasn’t given. You can allow it in ${name}’s settings.`);
        return;
      }
      set({ connected: true });
      setNote(await syncHealth());
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    setNote(await syncHealth());
    setBusy(false);
  }

  return (
    <Card title={name}>
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: tint(0.16, HEART) }}>
            <HeartPulse size={20} color={HEART} />
          </View>
          <Text className="flex-1 text-sm" style={{ color: colors.textSecondary }}>
            {connected
              ? `Connected${lastSyncAt ? ` · synced ${ago(lastSyncAt)}` : ''}`
              : `Bring in what your phone and watch already track, so you don’t have to type it.`}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {READS.map(({ icon: Icon, label }) => (
            <View key={label} className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
              <Icon size={13} color={colors.textMuted} />
              <Text className="text-xs" style={{ color: colors.textSecondary }}>{label}</Text>
            </View>
          ))}
        </View>
        {(note ?? (connected ? lastResult : null)) && (
          <Text accessibilityLabel="Health sync result" className="text-sm" style={{ color: colors.textPrimary }}>{note ?? lastResult}</Text>
        )}
        {connected ? (
          <View className="flex-row flex-wrap gap-2">
            <PressableScale accessibilityRole="button" accessibilityLabel={`Sync ${name} now`} onPress={syncNow} disabled={busy}
              className="flex-row items-center gap-1.5 px-4 py-2.5 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark, opacity: busy ? 0.6 : 1 }}>
              <RefreshCw size={14} color="white" />
              <Text className="text-sm font-semibold text-white">{busy ? 'Syncing…' : 'Sync now'}</Text>
            </PressableScale>
            {provider.openSettings && (
              <PressableScale accessibilityRole="button" onPress={provider.openSettings} className="flex-row items-center gap-1.5 px-4 py-2.5 rounded-full border" style={{ borderColor: colors.gridline }}>
                <Settings2 size={14} color={colors.textSecondary} />
                <Text className="text-sm" style={{ color: colors.textSecondary }}>Manage access</Text>
              </PressableScale>
            )}
            <PressableScale accessibilityRole="button" accessibilityLabel={`Disconnect ${name}`} onPress={() => { set({ connected: false }); setNote(`Disconnected. Nothing more is read from ${name}; what was already added stays.`); }} className="px-4 py-2.5">
              <Text className="text-sm" style={{ color: colors.textMuted }}>Disconnect</Text>
            </PressableScale>
          </View>
        ) : (
          <PressableScale accessibilityRole="button" accessibilityLabel={`Connect ${name}`} onPress={connect} disabled={busy}
            className="items-center py-3 rounded-full" style={{ backgroundColor: colors.brandPrimaryDark, opacity: busy ? 0.6 : 1 }}>
            <Text className="text-sm font-semibold text-white">{busy ? 'Connecting…' : `Connect ${name}`}</Text>
          </PressableScale>
        )}
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          Read only — the app never writes to {name}. What you’ve typed in yourself is kept; your phone’s step count is used when it’s higher.
        </Text>
      </View>
    </Card>
  );
}

/** Syncs when the app comes back to the foreground, at most hourly, while connected. */
export function HealthAutoSync() {
  useEffect(() => {
    const maybe = () => {
      const { connected, lastSyncAt } = useHealthLink.getState();
      if (connected && getHealthProvider() && (!lastSyncAt || Date.now() - new Date(lastSyncAt).getTime() > AUTO_SYNC_MS)) void syncHealth();
    };
    maybe();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && maybe());
    return () => sub.remove();
  }, []);
  return null;
}
