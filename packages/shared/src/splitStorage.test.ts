import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, createSplitStorage, type KeyValueStore } from './splitStorage';

/** An in-memory store that records every write, so tests can say what was — and wasn't — touched. */
function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: string[] = [];
  const removes: string[] = [];
  const store: KeyValueStore = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      writes.push(k);
      data.set(k, v);
    },
    removeItem: async (k) => {
      removes.push(k);
      data.delete(k);
    },
  };
  return { store, data, writes, removes, clearLog: () => (writes.length = removes.length = 0) };
}

interface State {
  profile: { name: string } | null;
  foods: { id: number }[];
  water: { date: string; ml: number }[];
  seenWeek: string | null;
  act?: () => void;
}
const foods = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: from + i }));
const NAME = 'app';

describe('createSplitStorage', () => {
  it('round-trips a store, version included', async () => {
    const m = memory();
    const state: State = { profile: { name: 'Sam' }, foods: foods(3), water: [{ date: '2026-10-01', ml: 500 }], seenWeek: null };
    await createSplitStorage<State>(m.store).setItem(NAME, { state, version: 2 });
    // A fresh instance: nothing remembered, everything read back from the store.
    expect(await createSplitStorage<State>(m.store).getItem(NAME)).toEqual({ state, version: 2 });
  });

  it('returns null when nothing has been saved', async () => {
    expect(await createSplitStorage<State>(memory().store).getItem(NAME)).toBeNull();
  });

  it('never stores the store’s functions', async () => {
    const m = memory();
    await createSplitStorage<State>(m.store).setItem(NAME, { state: { profile: null, foods: [], water: [], seenWeek: null, act: () => {} } });
    expect([...m.data.keys()].some((k) => k.includes('act'))).toBe(false);
  });

  it('cuts a long list into chunks no bigger than the limit', async () => {
    const m = memory();
    await createSplitStorage<State>(m.store).setItem(NAME, { state: { profile: null, foods: foods(CHUNK_SIZE * 2 + 7), water: [], seenWeek: null } });
    const chunks = [0, 1, 2].map((i) => JSON.parse(m.data.get(`${NAME}:foods:${i}`)!).length);
    expect(chunks).toEqual([CHUNK_SIZE, CHUNK_SIZE, 7]);
    expect(m.data.has(`${NAME}:foods:3`)).toBe(false);
  });

  it('writes only what changed: one water tap does not rewrite the food history', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    const state: State = { profile: { name: 'Sam' }, foods: foods(CHUNK_SIZE * 3), water: [], seenWeek: null };
    await storage.setItem(NAME, { state });
    m.clearLog();
    await storage.setItem(NAME, { state: { ...state, water: [{ date: '2026-10-01', ml: 250 }] } });
    expect(m.writes).toEqual([`${NAME}:water:0`, NAME]); // the list gained its first chunk, so the manifest changes too
    m.clearLog();
    await storage.setItem(NAME, { state: { ...state, water: [{ date: '2026-10-01', ml: 500 }] } });
    expect(m.writes).toEqual([`${NAME}:water:0`]);
  });

  it('appending to a long list rewrites only its last chunk', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    const state: State = { profile: null, foods: foods(CHUNK_SIZE * 2 + 10), water: [], seenWeek: null };
    await storage.setItem(NAME, { state });
    m.clearLog();
    await storage.setItem(NAME, { state: { ...state, foods: [...state.foods, { id: 99999 }] } });
    expect(m.writes).toEqual([`${NAME}:foods:2`]);
  });

  it('saving the same state again writes nothing', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    const state: State = { profile: { name: 'Sam' }, foods: foods(10), water: [], seenWeek: null };
    await storage.setItem(NAME, { state });
    m.clearLog();
    await storage.setItem(NAME, { state: { ...state } });
    expect(m.writes).toEqual([]);
    expect(m.removes).toEqual([]);
  });

  it('after a restart, an unchanged store is not rewritten either', async () => {
    const m = memory();
    await createSplitStorage<State>(m.store).setItem(NAME, { state: { profile: { name: 'Sam' }, foods: foods(CHUNK_SIZE + 5), water: [], seenWeek: null } });
    const restarted = createSplitStorage<State>(m.store);
    const loaded = (await restarted.getItem(NAME))!;
    m.clearLog();
    await restarted.setItem(NAME, { state: { ...loaded.state, seenWeek: '2026-09-28' } });
    expect(m.writes).toEqual([`${NAME}:seenWeek`]);
  });

  it('removes chunks a shrunken list no longer needs', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    const state: State = { profile: null, foods: foods(CHUNK_SIZE * 2 + 1), water: [], seenWeek: null };
    await storage.setItem(NAME, { state });
    await storage.setItem(NAME, { state: { ...state, foods: state.foods.slice(0, CHUNK_SIZE) } });
    expect(m.data.has(`${NAME}:foods:1`)).toBe(false);
    expect(m.data.has(`${NAME}:foods:2`)).toBe(false);
    expect((await createSplitStorage<State>(m.store).getItem(NAME))!.state.foods).toHaveLength(CHUNK_SIZE);
  });

  it('a delete in the middle keeps every remaining item, once each', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    const all = foods(CHUNK_SIZE * 2 + 3);
    await storage.setItem(NAME, { state: { profile: null, foods: all, water: [], seenWeek: null } });
    const without = all.filter((f) => f.id !== 17);
    await storage.setItem(NAME, { state: { profile: null, foods: without, water: [], seenWeek: null } });
    expect((await createSplitStorage<State>(m.store).getItem(NAME))!.state.foods).toEqual(without);
  });

  it('reads the old single-document format, then replaces it with the split layout', async () => {
    const legacy = { state: { profile: { name: 'Sam' }, foods: foods(4), water: [], seenWeek: '2026-09-21' }, version: 0 };
    const m = memory({ [NAME]: JSON.stringify(legacy) });
    const storage = createSplitStorage<State>(m.store);
    const loaded = (await storage.getItem(NAME))!;
    expect(loaded).toEqual(legacy);
    await storage.setItem(NAME, { state: loaded.state, version: 1 });
    expect(JSON.parse(m.data.get(NAME)!).format).toBe('split');
    expect(m.data.get(NAME)!.includes('Sam')).toBe(false); // the document itself no longer holds the data
    expect(await createSplitStorage<State>(m.store).getItem(NAME)).toEqual({ state: loaded.state, version: 1 });
  });

  it('survives an unreadable piece: that piece is lost, the rest loads', async () => {
    const m = memory();
    await createSplitStorage<State>(m.store).setItem(NAME, { state: { profile: { name: 'Sam' }, foods: foods(CHUNK_SIZE + 2), water: [], seenWeek: null } });
    m.data.set(`${NAME}:foods:0`, '{not json');
    m.data.delete(`${NAME}:profile`);
    const loaded = (await createSplitStorage<State>(m.store).getItem(NAME))!;
    expect(loaded.state.foods).toEqual(foods(2, CHUNK_SIZE));
    expect('profile' in loaded.state).toBe(false); // left for the store's own default
    expect(loaded.state.seenWeek).toBeNull();
  });

  it('treats a corrupt manifest as nothing saved rather than throwing', async () => {
    expect(await createSplitStorage<State>(memory({ [NAME]: 'garbage' }).store).getItem(NAME)).toBeNull();
  });

  it('applies saves in the order they were made, however slow the store is', async () => {
    const m = memory();
    let delay = 30;
    const slow: KeyValueStore = {
      getItem: m.store.getItem,
      removeItem: m.store.removeItem,
      // Each write is slower to start than the one after it — the race a real disk can produce.
      setItem: (k, v) => new Promise((r) => setTimeout(() => r(m.store.setItem(k, v)), (delay -= 10))),
    };
    const storage = createSplitStorage<State>(slow);
    const base: State = { profile: null, foods: [], water: [], seenWeek: null };
    await Promise.all(['a', 'b', 'c'].map((seenWeek) => storage.setItem(NAME, { state: { ...base, seenWeek } })));
    expect(JSON.parse(m.data.get(`${NAME}:seenWeek`)!)).toBe('c');
  });

  it('removeItem clears every piece', async () => {
    const m = memory();
    const storage = createSplitStorage<State>(m.store);
    await storage.setItem(NAME, { state: { profile: { name: 'Sam' }, foods: foods(CHUNK_SIZE + 1), water: [], seenWeek: null } });
    await storage.removeItem(NAME);
    expect(m.data.size).toBe(0);
  });

  it('a field that changes from a list to a single value (or back) leaves nothing behind', async () => {
    const m = memory();
    const storage = createSplitStorage<Record<string, unknown>>(m.store);
    await storage.setItem(NAME, { state: { thing: [1, 2, 3] } });
    await storage.setItem(NAME, { state: { thing: 'now a string' } });
    expect([...m.data.keys()].sort()).toEqual([NAME, `${NAME}:thing`]);
    await storage.setItem(NAME, { state: { thing: [4] } });
    expect([...m.data.keys()].sort()).toEqual([NAME, `${NAME}:thing:0`]);
    expect((await createSplitStorage<Record<string, unknown>>(m.store).getItem(NAME))!.state).toEqual({ thing: [4] });
  });
});
