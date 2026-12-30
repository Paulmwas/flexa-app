import type { HealthStatus } from '@/engine/types';

export type PregnancyAnswer = 'no' | 'pregnant' | 'postnatal';

/**
 * Health check result (rules A1–A4). Pregnancy and recent birth take priority because they
 * change which exercises are safe; any "yes" otherwise means "check with a professional".
 */
export function healthStatusFrom(answers: (boolean | null)[], pregnancy: PregnancyAnswer | null): HealthStatus | null {
  if (answers.some((a) => a === null) || pregnancy === null) return null; // not finished
  if (pregnancy === 'pregnant') return 'pregnant';
  if (pregnancy === 'postnatal') return 'postnatal';
  return answers.some((a) => a) ? 'see_clinician' : 'clear';
}
