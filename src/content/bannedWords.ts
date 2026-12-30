/**
 * Words and phrases Flexa never shows to the user.
 * Source: research/B-habits-food.md §6 rule 17 and the kindness rules in BUILD_PROMPT.md.
 * Checked against every string by __tests__/strings-test.ts.
 */
export const bannedPhrases = [
  'missed',
  'failed',
  'failure',
  'streak lost',
  'lost your streak',
  'lazy',
  'no excuses',
  'burn off',
  'earn your',
  'cheat day',
  'guilt',
  'calorie',
  'lose weight',
  'weight loss',
  'fat loss',
  'blocked',
] as const;

/** Returns the banned phrases found in a piece of text (case-insensitive). */
export function findBanned(text: string): string[] {
  const lower = text.toLowerCase();
  return bannedPhrases.filter((p) => lower.includes(p));
}
