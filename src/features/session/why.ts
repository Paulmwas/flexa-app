/**
 * "Why this session?" — turns the engine's fired rules into plain reasons. Pure and tested.
 * Never states day counts or anything that reads as a missed day (B rules 17–18).
 */
import { strings } from '@/content/strings.en';
import type { Session } from '@/engine/types';

const w = strings.why;

export function whyReasons(s: Session): string[] {
  const fired = new Set(s.firedRules);
  const out: string[] = [];

  // What today is.
  if (s.kind === 'mobility') out.push(w.mobility);
  else if (s.kind === 'seven') out.push(w.seven);
  else out.push(w.alternate);

  // Safety comes first.
  if (fired.has('A1')) out.push(w.healthUnanswered);
  if (fired.has('A2') || fired.has('A3') || fired.has('A4')) out.push(w.healthGentle);
  if (fired.has('A5')) out.push(w.healthChanged);
  if (fired.has('A6')) out.push(w.unwell);
  if (fired.has('A8')) out.push(w.avoidMove);
  if (fired.has('A9')) out.push(w.avoidArea);

  // How hard, and why.
  if (s.label === 'welcome_back') out.push(w.welcomeBack);
  else if (s.label === 'fresh_start') out.push(w.freshStart);
  else if (fired.has('A31')) out.push(w.firstBack);
  if (s.label === 'recharge') out.push(fired.has('A27') ? w.rechargeAuto : w.rechargeChosen);
  if (fired.has('A26')) out.push(w.firstWeeks);
  if (fired.has('B14')) out.push(w.tooHard);
  if (fired.has('A10') || s.messages.includes('sore_other_muscles')) out.push(w.sore);
  if (fired.has('A29')) out.push(s.offers.includes('easier') ? w.sleptBadlyOffer : w.easierChosen);
  if (s.items.some((i) => i.block === 'main' && i.tempo === 'slow')) out.push(w.slowTempo);
  if (fired.has('A13')) out.push(w.pullPush);

  if (s.kind !== 'mobility') out.push(w.levels);
  return out;
}
