/**
 * Plan engine types. The engine is pure: data in, plan out. No React, no DB, no clock.
 * Rule IDs ("A22", "B14") point to research/A-training.md §12 and research/B-habits-food.md §6.
 */

/** ISO calendar date, "YYYY-MM-DD", in the user's local time zone. */
export type ISODate = string;

export type Slot =
  | 'push_h'
  | 'pull_h'
  | 'pull_v'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'core_front'
  | 'core_side'
  | 'core_rotation'
  | 'carry';

export type CatalogueSlot = Slot | 'mobility';

/** Things the user may have, or has confirmed are safe to use. */
export type Requirement = 'band' | 'backpack' | 'table' | 'door';

export type BodyArea =
  | 'shoulder'
  | 'elbow'
  | 'wrist'
  | 'lower_back'
  | 'hip'
  | 'knee'
  | 'ankle'
  | 'neck';

export type Exercise = {
  id: string;
  name: string;
  slot: CatalogueSlot;
  level: number;
  requires: Requirement[];
  loads: BodyArea[];
  cues: string[];
  isHold?: boolean;
  unilateral?: boolean;
  /** Lying flat on the back (avoided in pregnancy, rule A3). */
  supine?: boolean;
  /** Single-leg balance (avoided at L4 in pregnancy, rule A3). */
  balance?: boolean;
  retired?: boolean;
};

export type Catalogue = { catalogueVersion: number; exercises: Exercise[] };

export type HealthStatus = 'unanswered' | 'clear' | 'see_clinician' | 'pregnant' | 'postnatal';

export type Profile = {
  healthStatus: HealthStatus;
  /** Set when the user confirms a health worker cleared them (pregnancy / clinician follow-up). */
  clearedByClinician: boolean;
  /** Date of the last health check. Rule A7: ask again after 12 months. */
  healthCheckedAt: ISODate | null;
};

export type Settings = {
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  daysOfWeek: number[];
  sessionMinutes: SessionMinutes;
  /** Owned kit plus safety confirmations ('table' = passed the table test, 'door' = door is safe). */
  available: Requirement[];
  noJumping: boolean;
  smallSpace: boolean;
};

export type SessionMinutes = 7 | 15 | 25 | 40;

export type Feeling = 'easy' | 'good' | 'hard' | 'very_hard';
export type ExerciseRating = 'easy' | 'good' | 'very_hard';
export type PainKind = 'sharp' | 'cardiac' | 'sore' | 'tired';

export type SessionKind = 'planned' | 'seven' | 'gentle' | 'mobility';

/** A finished (or partly finished) session, as the engine needs it. */
export type SessionRecord = {
  date: ISODate;
  kind: SessionKind;
  completed: boolean;
  feeling: Feeling | null;
  /** Which template variant ran, for back-to-back rotation (rule A12). */
  variant: 'A' | 'B' | null;
};

export type PainReport = {
  date: ISODate;
  kind: PainKind;
  exerciseId: string | null;
  bodyArea: BodyArea | null;
};

/** How the user feels this morning (chips on the Today screen). */
export type TodayFlags = {
  sore: boolean;
  sleptBadly: boolean;
  unwell: boolean;
};

/** Per-slot progression state, updated by adaptAfterSession. */
export type SlotState = {
  level: number;
  /** Target reps (rep exercises) for the next session. */
  reps: number;
  /** Target seconds (holds) for the next session. */
  seconds: number;
  /** Extra sets earned at the top level (rule A22). */
  extraSets: number;
  easyTopStreak: number;
  veryHardStreak: number;
  /** Use a slow 3-second lowering tempo (rule A23). */
  slowTempo: boolean;
  /** The level changed last session; used by rule A23. */
  levelJustRaised: boolean;
};

export type TrainingState = {
  slots: Record<Slot, SlotState>;
  /** exerciseId → number of upcoming sessions to avoid it (rule A8). */
  avoid: Record<string, number>;
};

export type History = {
  sessions: SessionRecord[];
  pain: PainReport[];
  /** Date of the first ever session, for the weeks 1–2 ramp (rule A26). */
  firstSessionDate: ISODate | null;
};

export type BuildInput = {
  today: ISODate;
  profile: Profile;
  settings: Settings;
  catalogue: Catalogue;
  state: TrainingState;
  history: History;
  flags: TodayFlags;
  /** Ask for the 7-minute version instead of the planned length. */
  requestSeven?: boolean;
  /** The user accepted an offered recharge week covering today (rule A28). */
  chooseRecharge?: boolean;
  /** The user picked "easier" after a bad night (rule A29): RIR +1, one level easier. */
  requestEasier?: boolean;
};

export type Block = 'warmup' | 'main' | 'cooldown';

export type SessionItem = {
  exerciseId: string;
  slot: CatalogueSlot;
  block: Block;
  sets: number;
  reps: number | null;
  seconds: number | null;
  perSide: boolean;
  restAfterS: number;
  tempo: 'normal' | 'slow';
  /** Superset group number within the main block (items with the same group alternate). */
  group: number;
};

export type SessionLabel = 'normal' | 'welcome_back' | 'fresh_start' | 'recharge' | 'gentle';

/** Message keys; the UI turns them into words from strings.en.ts. */
export type MessageKey =
  | 'finish_health_check'
  | 'see_clinician'
  | 'pregnancy_check'
  | 'postnatal_check'
  | 'stop_today'
  | 'unwell_rest'
  | 'welcome_back'
  | 'fresh_start'
  | 'health_changed_question'
  | 'health_check_due'
  | 'sore_other_muscles'
  | 'recharge_week'
  | 'pain_area_clinician'
  | 'seven_streak_question';

export type Offer = 'shorter' | 'easier' | 'recharge_week' | 'extra_session';

export type Session = {
  date: ISODate;
  kind: SessionKind;
  label: SessionLabel;
  minutes: number;
  /** Target reps in reserve for main work. */
  rir: number;
  variant: 'A' | 'B' | null;
  items: SessionItem[];
  firedRules: string[];
  messages: MessageKey[];
  offers: Offer[];
};

/** Result of trying to build today's session. */
export type BuildResult =
  | { status: 'ready'; session: Session }
  | { status: 'blocked'; reason: 'cardiac_today' | 'already_done'; messages: MessageKey[]; firedRules: string[] };

/** What happened to one exercise in a finished session, for adaptAfterSession. */
export type ItemResult = {
  slot: Slot;
  exerciseId: string;
  rating: ExerciseRating | null;
  /** Reps (or seconds for holds) achieved per set. */
  perSet: number[];
  isHold: boolean;
};
