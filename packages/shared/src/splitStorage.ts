/** The slice of a key-value store this needs — AsyncStorage and localStorage both fit. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem(key: string): Promise<void> | void;
}

/** What zustand's persist middleware hands a storage: the state and the version it was saved at. */
export interface StoredValue<S> {
  state: S;
  version?: number;
}

/** Items per stored piece of a list. Around 150–250 KB of logged meals: far below any per-value
 * limit, and small enough that rewriting one is cheap. */
export const CHUNK_SIZE = 500;

interface Manifest {
  format: 'split';
  version?: number;
  /** Field name → how many chunks its list is stored in, or null for a field stored whole. */
  fields: Record<string, number | null>;
}

/**
 * Persist a store as one small value per field, with long lists cut into chunks — and write only
 * the pieces that changed.
 *
 * The store used to be saved as a single JSON document, rewritten in full on every change. That
 * meant tapping the water button re-serialised and re-wrote every meal ever logged, so saving got
 * slower for exactly the people who use the app most; and the whole history had to fit in one
 * stored value, which on Android is a hard ceiling of a couple of megabytes, past which the value
 * can no longer be read back at all.
 *
 * Here each field is its own key (`name:field`), and an array is stored as chunks
 * (`name:field:0`, `:1`, …) of CHUNK_SIZE items. A write compares each piece with what was last
 * written — by identity, which is what an immutable store gives for free — and skips the ones that
 * are the same. Logging a meal rewrites the last chunk of one list; nothing else is touched.
 *
 * A manifest under `name` lists the fields and their chunk counts. It is written after the pieces
 * it describes, so a write cut short leaves the previous manifest pointing at pieces that are
 * each either old or new — never at a missing one.
 *
 * A value in the old single-document format is read as it is, and replaced by the split layout
 * the next time the store saves.
 */
export function createSplitStorage<S extends object>(store: KeyValueStore) {
  /** What is on disk, as last read or written: per field, the value (or the chunks' item lists). */
  let written: Record<string, { whole?: unknown; chunks?: unknown[][] }> = {};
  let onDisk: Manifest | null = null;
  // Writes are chained so they land in the order they were made. Without it two saves in quick
  // succession race, and the older one finishing last would put stale data back.
  let queue: Promise<unknown> = Promise.resolve();

  const fieldKey = (name: string, field: string) => `${name}:${field}`;
  const chunkKey = (name: string, field: string, i: number) => `${name}:${field}:${i}`;
  const sameItems = (a: unknown[] | undefined, b: unknown[]) => !!a && a.length === b.length && a.every((item, i) => item === b[i]);

  async function read(name: string): Promise<StoredValue<S> | null> {
    const raw = await store.getItem(name);
    if (raw === null) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    const manifest = parsed as Partial<Manifest> & Partial<StoredValue<S>>;
    if (manifest.format !== 'split' || !manifest.fields) {
      // The old single-document format. Nothing is recorded as written, so the first save
      // writes every piece in the new layout.
      written = {};
      onDisk = null;
      return manifest.state !== undefined ? { state: manifest.state, version: manifest.version } : null;
    }

    const state: Record<string, unknown> = {};
    const seen: typeof written = {};
    await Promise.all(
      Object.entries(manifest.fields).map(async ([field, chunkCount]) => {
        if (chunkCount === null) {
          const value = await store.getItem(fieldKey(name, field));
          const parsedValue = value === null ? undefined : safeParse(value);
          if (parsedValue === undefined) return; // missing or unreadable: the field keeps its initial value
          state[field] = parsedValue;
          seen[field] = { whole: state[field] };
          return;
        }
        const pieces = await Promise.all(Array.from({ length: chunkCount }, (_, i) => store.getItem(chunkKey(name, field, i))));
        // One unreadable chunk costs that chunk, not the whole store.
        const chunks = pieces.map((p) => {
          const items = p === null ? undefined : safeParse(p);
          return Array.isArray(items) ? items : [];
        });
        state[field] = chunks.flat();
        // Re-cut from the assembled list, so what's remembered lines up with how the next write
        // will cut it even if a chunk came back short.
        seen[field] = { chunks: cut(state[field] as unknown[]) };
      })
    );
    written = seen;
    onDisk = manifest as Manifest;
    return { state: state as S, version: manifest.version };
  }

  function safeParse(json: string): unknown {
    try {
      return JSON.parse(json);
    } catch {
      return undefined;
    }
  }

  function cut(list: unknown[]): unknown[][] {
    const chunks: unknown[][] = [];
    for (let i = 0; i < list.length; i += CHUNK_SIZE) chunks.push(list.slice(i, i + CHUNK_SIZE));
    return chunks;
  }

  async function write(name: string, value: StoredValue<S>): Promise<void> {
    const fields: Manifest['fields'] = {};
    const next: typeof written = {};
    const sets: [string, string][] = [];
    const removals: string[] = [];

    for (const [field, fieldValue] of Object.entries(value.state)) {
      if (typeof fieldValue === 'function' || fieldValue === undefined) continue; // actions aren't state
      const before = written[field];
      if (Array.isArray(fieldValue)) {
        const chunks = cut(fieldValue);
        fields[field] = chunks.length;
        next[field] = { chunks };
        chunks.forEach((chunk, i) => {
          if (!sameItems(before?.chunks?.[i], chunk)) sets.push([chunkKey(name, field, i), JSON.stringify(chunk)]);
        });
        for (let i = chunks.length; i < (before?.chunks?.length ?? 0); i++) removals.push(chunkKey(name, field, i));
        if (before && before.chunks === undefined) removals.push(fieldKey(name, field)); // was stored whole
      } else {
        fields[field] = null;
        next[field] = { whole: fieldValue };
        if (!before || before.chunks !== undefined || before.whole !== fieldValue) sets.push([fieldKey(name, field), JSON.stringify(fieldValue)]);
        for (let i = 0; i < (before?.chunks?.length ?? 0); i++) removals.push(chunkKey(name, field, i)); // was a list
      }
    }
    for (const [field, before] of Object.entries(written)) {
      if (field in fields) continue; // a field that no longer exists
      if (before.chunks) before.chunks.forEach((_, i) => removals.push(chunkKey(name, field, i)));
      else removals.push(fieldKey(name, field));
    }

    const manifest: Manifest = { format: 'split', version: value.version, fields };
    // Compared field by field: the same fields in a different order is not a change.
    const before = onDisk;
    const manifestChanged =
      !before ||
      before.version !== manifest.version ||
      Object.keys(before.fields).length !== Object.keys(fields).length ||
      Object.entries(fields).some(([field, count]) => !(field in before.fields) || before.fields[field] !== count);
    if (sets.length === 0 && removals.length === 0 && !manifestChanged) return;

    await Promise.all(sets.map(([key, json]) => store.setItem(key, json)));
    if (manifestChanged) await store.setItem(name, JSON.stringify(manifest));
    // Only once nothing points at them any more.
    await Promise.all(removals.map((key) => store.removeItem(key)));
    written = next;
    onDisk = manifest;
  }

  async function remove(name: string): Promise<void> {
    const keys = [name];
    for (const [field, before] of Object.entries(written)) {
      if (before.chunks) before.chunks.forEach((_, i) => keys.push(chunkKey(name, field, i)));
      else keys.push(fieldKey(name, field));
    }
    written = {};
    onDisk = null;
    await Promise.all(keys.map((key) => store.removeItem(key)));
  }

  const inOrder = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task, task);
    queue = result.catch(() => {});
    return result;
  };

  return {
    getItem: (name: string) => inOrder(() => read(name)),
    setItem: (name: string, value: StoredValue<S>) => inOrder(() => write(name, value)),
    removeItem: (name: string) => inOrder(() => remove(name)),
  };
}
