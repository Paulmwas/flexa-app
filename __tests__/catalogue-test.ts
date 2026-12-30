import { findBanned } from '@/content/bannedWords';
import { catalogue } from '@/content/catalogue';
import { SLOTS } from '@/engine';
import { MOBILITY_SESSION, templateFor } from '@/engine/templates';

describe('exercise catalogue v1', () => {
  const ids = catalogue.exercises.map((e) => e.id);

  it('has unique IDs that start with their slot', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of catalogue.exercises) expect(e.id.startsWith(`${e.slot}.`)).toBe(true);
  });

  it('has at least 35 exercises', () => {
    expect(catalogue.exercises.length).toBeGreaterThanOrEqual(35);
  });

  it.each(SLOTS)('slot %s has a level-1 move that needs no kit', (slot) => {
    expect(catalogue.exercises.some((e) => e.slot === slot && e.level === 1 && e.requires.length === 0)).toBe(true);
  });

  it('levels are 1–4 and every exercise has 1–3 cues', () => {
    for (const e of catalogue.exercises) {
      expect(e.level).toBeGreaterThanOrEqual(1);
      expect(e.level).toBeLessThanOrEqual(4);
      expect(e.cues.length).toBeGreaterThanOrEqual(1);
      expect(e.cues.length).toBeLessThanOrEqual(3);
    }
  });

  it('names and cues contain no banned words', () => {
    for (const e of catalogue.exercises) {
      expect(findBanned([e.name, ...e.cues].join(' '))).toEqual([]);
    }
  });

  it('table moves require the table test and towel rows the door check (A35, A38)', () => {
    for (const e of catalogue.exercises) {
      if (/table/i.test(e.name) && e.slot !== 'push_h') expect(e.requires).toContain('table');
      if (/towel door/i.test(e.name)) expect(e.requires).toContain('door');
    }
  });

  it('every mobility ID used by templates exists', () => {
    const used = [
      ...MOBILITY_SESSION,
      ...([7, 15, 25, 40] as const).flatMap((m) => [...templateFor(m, 'A').warmup, ...templateFor(m, 'A').cooldown]),
    ];
    for (const id of used) expect(ids).toContain(id);
  });
});
