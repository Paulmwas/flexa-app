/**
 * Coach wording styles (research/E-design.md §7). All styles are open from day 1.
 * What changes: how the coach addresses the person, a little vocabulary, sentence rhythm.
 * What never changes: belief in the person, safety lines, effort level, kindness rules.
 * The safety line keeps the same meaning in every style. Banned words are checked by a test.
 */
export type CoachStyle = 'neutral' | 'masculine' | 'feminine';

export const COACH_STYLES: CoachStyle[] = ['neutral', 'masculine', 'feminine'];

export type CoachOptions = {
  style: CoachStyle;
  /** Use "brother" / "sister". Optional; neutral never uses an address. */
  address: boolean;
};

type Lines = {
  start: (minutes: number) => string;
  midSet: string;
  rest: (seconds: number) => string;
  lastSet: string;
  finish: string;
  welcomeBack: string;
  badDay: string;
  tomorrow: (focus: string, minutes: number, when: string) => string;
  pain: string;
  halfway: string;
};

function lines(style: CoachStyle, address: boolean): Lines {
  const name = style === 'masculine' ? 'brother' : style === 'feminine' ? 'sister' : null;
  const a = address && name ? name : null;
  /** ", brother" or "" */
  const tail = a ? `, ${a}` : '';

  switch (style) {
    case 'masculine':
      return {
        start: (m) => `Let's go${tail}. ${m} minutes.`,
        midSet: 'Solid. Keep that pace.',
        rest: () => 'Rest. Shake it out. Breathe.',
        lastSet: 'Last set. Make it clean.',
        finish: "Done. That's today handled. Respect.",
        welcomeBack: `Good to see you${tail}. No catching up needed. We start easy today.`,
        badDay: 'Rough morning? Seven minutes still counts.',
        tomorrow: (f, m, w) => `Next: ${f}, ${m} minutes. See you ${w}.`,
        pain: "Sharp pain means stop. That's not weakness. Swap it or rest.",
        halfway: 'Halfway. Hold steady.',
      };
    case 'feminine':
      return {
        start: (m) => `${m} minutes, just for you${tail}. Let's begin.`,
        midSet: 'Lovely and steady. Stay with it.',
        rest: () => 'Rest now. Let your shoulders drop and breathe.',
        lastSet: 'Last set. Smooth and strong.',
        finish: 'Done. You showed up for yourself today.',
        welcomeBack: `Welcome back${tail}. Nothing to make up. Today is a gentle restart.`,
        badDay: 'Low-energy day? Seven easy minutes is a real win.',
        tomorrow: (f, m, w) => `Next: ${f}, ${m} minutes. I'll be here ${w}.`,
        pain: 'If something hurts sharply, stop now. Swap it or rest.',
        halfway: 'Halfway there. Stay with it.',
      };
    default:
      return {
        start: (m) => `${m} minutes today. Ready when you are.`,
        midSet: 'Good rhythm. Keep going.',
        rest: (s) => `Rest. ${s} seconds. Breathe slowly.`,
        lastSet: 'Last set. Take your time with it.',
        finish: 'Session complete. Well done.',
        welcomeBack: "Welcome back. Nothing to make up. Today's session is a little lighter.",
        badDay: 'Short on energy? The 7-minute version still counts.',
        tomorrow: (f, m, w) => `Next: ${f}, ${m} minutes, ${w}.`,
        pain: 'Sharp pain? Stop this exercise. You can swap it or end the session.',
        halfway: 'Halfway.',
      };
  }
}

export function coach(opts: CoachOptions): Lines {
  return lines(opts.style, opts.address);
}

/** Labels for the style picker. */
export const coachStyleLabels: Record<CoachStyle, string> = {
  neutral: 'Neutral',
  masculine: 'Masculine',
  feminine: 'Feminine',
};

export const coachStyleSamples: Record<CoachStyle, string> = {
  neutral: lines('neutral', false).finish,
  masculine: lines('masculine', true).finish,
  feminine: lines('feminine', true).finish,
};
