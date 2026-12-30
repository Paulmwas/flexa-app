import { strings } from './strings.en';

/** Time-of-day greeting for the Today screen. */
export function greetingFor(hour: number): string {
  if (hour < 12) return strings.today.greetingMorning;
  if (hour < 18) return strings.today.greetingAfternoon;
  return strings.today.greetingEvening;
}
