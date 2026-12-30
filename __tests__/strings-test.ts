import { findBanned } from '@/content/bannedWords';
import { greetingFor } from '@/content/greeting';
import { messageText, strings } from '@/content/strings.en';

function allStrings(obj: unknown, path = 'strings'): [string, string][] {
  if (typeof obj === 'string') return [[path, obj]];
  // Template functions: check them with sample arguments.
  if (typeof obj === 'function') return allStrings((obj as (...a: unknown[]) => unknown)(3, 4, true), `${path}()`);
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => allStrings(v, `${path}.${k}`));
  }
  return [];
}

describe('strings.en', () => {
  const entries = [...allStrings(strings), ...allStrings(messageText, 'messageText')];

  it('has strings to check', () => {
    expect(entries.length).toBeGreaterThan(10);
  });

  it.each(entries)('%s contains no banned words', (_path, text) => {
    expect(findBanned(text)).toEqual([]);
  });

  it('message text never mentions day counts', () => {
    for (const text of Object.values(messageText)) expect(text).not.toMatch(/\d+\s*days?/i);
  });

  it('banned-word checker catches guilt language', () => {
    expect(findBanned('You MISSED 3 days and lost your streak')).toEqual(
      expect.arrayContaining(['missed', 'lost your streak']),
    );
  });
});

describe('greetingFor', () => {
  it('greets by time of day', () => {
    expect(greetingFor(6)).toBe(strings.today.greetingMorning);
    expect(greetingFor(13)).toBe(strings.today.greetingAfternoon);
    expect(greetingFor(20)).toBe(strings.today.greetingEvening);
  });
});
