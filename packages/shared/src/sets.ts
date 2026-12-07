import type { ExerciseLogEntry, SetEntry, SetKind } from './types';

export const setKind = (s: SetEntry): SetKind => s.kind ?? 'working';

/** Everything but warm-ups: what counts as work done. */
export const countedSets = (sets: SetEntry[]): SetEntry[] => sets.filter((s) => s.kind !== 'warmup');

/** Straight working sets only — what progression and records judge a lift on. */
export const workingSets = (sets: SetEntry[]): SetEntry[] => sets.filter((s) => !s.kind);

/** The same log with only the sets that count. */
export const countedLog = (log: ExerciseLogEntry): ExerciseLogEntry => ({ ...log, sets: countedSets(log.sets) });
