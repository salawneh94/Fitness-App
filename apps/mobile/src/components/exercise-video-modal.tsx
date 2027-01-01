import { useEffect, useState } from 'react';
import { ExternalLink, Pause, Play, X } from 'lucide-react-native';
import { Linking, Modal, ScrollView, Text, View } from 'react-native';
import WebView from 'react-native-webview';
import { useVideoPlayer, VideoView } from 'expo-video';
import type { Exercise } from '@fittrack/shared';
import { colors } from '@fittrack/shared';
import { useExerciseVideoUrl } from '@/lib/exercise-videos';
import PressableScale from '@/components/ui/pressable-scale';
import FormGuide from './form-guide';

/**
 * How an exercise is done: the demo, and under it the form cues in words — which need no signal,
 * and are all there is for an exercise with no video.
 *
 * The app's own clip when there is one — a short, silent loop, played in place and cached so it
 * works at the gym without signal — otherwise the YouTube demo, as before. If the clip can't be
 * played (no connection and not yet cached), it falls back to YouTube rather than show nothing.
 */
export default function ExerciseVideoModal({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const ownUrl = useExerciseVideoUrl(exercise.id);
  const [ownFailed, setOwnFailed] = useState(false);
  const useOwn = !!ownUrl && !ownFailed;

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}>
        <View className="rounded-2xl p-4 w-full" style={{ backgroundColor: colors.chartSurface, maxWidth: 480, maxHeight: '90%' }}>
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-1 min-w-0 mr-2">
              <Text className="font-semibold" style={{ color: colors.textPrimary }} numberOfLines={1}>
                {exercise.name}
              </Text>
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                {exercise.equipment} {exercise.sets && exercise.reps ? `· ${exercise.sets} × ${exercise.reps}` : exercise.notes ? `· ${exercise.notes}` : ''}
              </Text>
            </View>
            <PressableScale accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="p-1">
              <X size={18} color={colors.textPrimary} />
            </PressableScale>
          </View>

          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 16 }}>
          {useOwn ? (
            <OwnClip url={ownUrl} name={exercise.name} onFail={() => setOwnFailed(true)} />
          ) : exercise.videoId ? (
            <View className="rounded-xl overflow-hidden bg-black" style={{ aspectRatio: 16 / 9 }}>
              <WebView
                source={{ uri: `https://www.youtube-nocookie.com/embed/${exercise.videoId}?rel=0` }}
                allowsFullscreenVideo
                style={{ flex: 1, backgroundColor: 'black' }}
              />
            </View>
          ) : null}
          <FormGuide exerciseId={exercise.id} />

          <PressableScale
            onPress={() => exercise.videoUrl && Linking.openURL(exercise.videoUrl)}
            className="flex-row items-center justify-center gap-1.5 py-2"
          >
            <ExternalLink size={14} color={colors.brandPrimary} />
            <Text className="text-sm" style={{ color: colors.brandPrimary }}>
              {useOwn || exercise.videoId ? 'More videos on YouTube' : 'Search YouTube'}
            </Text>
          </PressableScale>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** A silent loop that starts by itself; tap to pause. Portrait, like the clips are shot. */
function OwnClip({ url, name, onFail }: { url: string; name: string; onFail: () => void }) {
  const player = useVideoPlayer({ uri: url, useCaching: true }, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    // Start once it can: on the web, play() before the video element has loaded does nothing.
    const settle = (status: string) => {
      if (status === 'error') onFail();
      else if (status === 'readyToPlay' && !player.playing) player.play();
    };
    settle(player.status);
    const status = player.addListener('statusChange', ({ status }) => settle(status));
    const play = player.addListener('playingChange', ({ isPlaying }) => setPlaying(isPlaying));
    return () => {
      status.remove();
      play.remove();
    };
  }, [player, onFail]);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={playing ? `Pause ${name} demo` : `Play ${name} demo`}
      onPress={() => (playing ? player.pause() : player.play())}
      className="rounded-xl overflow-hidden bg-black self-center w-full"
      style={{ aspectRatio: 4 / 5, maxHeight: 420 }}
    >
      <View testID="own-exercise-video" className="flex-1" pointerEvents="none">
        <VideoView player={player} nativeControls={false} contentFit="contain" style={{ flex: 1 }} />
      </View>
      {!playing && (
        <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <View className="w-14 h-14 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
            <Play size={24} color="white" />
          </View>
        </View>
      )}
      {playing && (
        <View className="absolute top-2 right-2 rounded-full p-1.5" style={{ backgroundColor: 'rgba(0,0,0,0.45)' }} pointerEvents="none">
          <Pause size={12} color="white" />
        </View>
      )}
    </PressableScale>
  );
}
