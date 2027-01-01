import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from './data/exercises';
import { FORM_CUES, formCue } from './data/formCues';

describe('form cues', () => {
  it('every exercise has them, and nothing else does', () => {
    const ids = EXERCISE_LIBRARY.map((e) => e.id);
    expect(ids.filter((id) => !FORM_CUES[id])).toEqual([]);
    expect(Object.keys(FORM_CUES).filter((id) => !ids.includes(id))).toEqual([]);
  });
  it('each part is a real sentence, short enough to read between sets', () => {
    for (const [id, c] of Object.entries(FORM_CUES)) {
      for (const part of [c.setup, c.move, c.avoid, ...(c.safety ? [c.safety] : [])]) {
        expect(part.length, `${id}: ${part}`).toBeGreaterThan(15);
        expect(part.length, `${id}: ${part}`).toBeLessThan(190);
        expect(part, id).toMatch(/^[A-Z].*\.$/);
      }
    }
  });
  it('no two exercises were given the same text by mistake', () => {
    const moves = Object.values(FORM_CUES).map((c) => `${c.setup} ${c.move}`);
    expect(new Set(moves).size).toBe(moves.length);
  });
  it('the lifts that can pin or drop you carry a safety note', () => {
    for (const id of ['bench-press', 'incline-bench-press', 'decline-bench-press', 'close-grip-bench-press', 'skull-crusher', 'squat', 'front-squat', 'smith-squat', 'good-morning', 'wall-handstand-push-up', 'freestanding-handstand', 'dragon-flag'])
      expect(formCue(id)?.safety, id).toBeTruthy();
  });
  it('nothing for an exercise the library doesn’t know', () => expect(formCue('made-up')).toBeNull());
});
