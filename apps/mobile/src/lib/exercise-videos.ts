import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { supabase } from './supabase';

/** How often the list of videos is re-checked. New clips are rare; a few hours late is fine. */
const REFRESH_MS = 6 * 60 * 60 * 1000;
const BUCKET = 'exercise-videos';

interface VideoEntry {
  path: string;
  version: number;
}

interface ExerciseVideosState {
  /** exercise id -> its clip in the exercise-videos bucket. */
  videos: Record<string, VideoEntry>;
  fetchedAt: number | null;
}

/**
 * Which exercises have the app's own demo clip.
 *
 * The clips live in a public Storage bucket, one per exercise, named by its id; the
 * `exercise_videos` table lists them. Kept on the device so the demo works offline once seen, and
 * re-checked every few hours, so a clip added or replaced on the server shows up without an app
 * update. Not per-user data: it survives sign-out.
 */
export const useExerciseVideos = create<ExerciseVideosState>()(
  persist((): ExerciseVideosState => ({ videos: {}, fetchedAt: null }), {
    name: 'exercise-videos',
    storage: createJSONStorage(() => AsyncStorage),
  })
);

let inFlight: Promise<void> | null = null;

/** Fetch the list if it's stale (or `force`). Failures leave the last known list in place. */
export function refreshExerciseVideos({ force = false } = {}): Promise<void> {
  const { fetchedAt } = useExerciseVideos.getState();
  if (!force && fetchedAt && Date.now() - fetchedAt < REFRESH_MS) return Promise.resolve();
  inFlight ??= (async () => {
    try {
      const { data, error } = await supabase.from('exercise_videos').select('exercise_id, path, version');
      if (error || !data) return;
      const videos: Record<string, VideoEntry> = {};
      for (const row of data) videos[row.exercise_id] = { path: row.path, version: row.version };
      useExerciseVideos.setState({ videos, fetchedAt: Date.now() });
    } catch {
      // Offline: keep what we had.
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** The clip's public URL — versioned, so a replaced clip isn't served from an old cache — or null. */
export function useExerciseVideoUrl(exerciseId: string): string | null {
  const entry = useExerciseVideos((s) => s.videos[exerciseId]);
  if (!entry) return null;
  const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(entry.path).data;
  return `${publicUrl}?v=${entry.version}`;
}
