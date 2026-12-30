import { strings } from '@/content/strings.en';
import { isoWeekday } from '@/engine';

/** "2027-01-13" → "Wed 13 Jan". */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  if (!m || !d) return iso;
  return `${strings.onboarding.weekdaysShort[isoWeekday(iso) - 1]} ${d} ${strings.onboarding.monthsShort[m - 1]}`;
}
