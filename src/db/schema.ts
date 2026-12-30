/**
 * Flexa on-device data model (BUILD_PROMPT.md §7).
 * - IDs are UUID strings made on the phone, so a later Django sync needs no remapping.
 * - Every table has created_at / updated_at / deleted_at (soft delete = "tombstone" for sync).
 * - Lists are stored as JSON text.
 * - Health answers live only here and never sync (research/F-tech-research.md §10).
 */
import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  deletedAt: text('deleted_at'),
};

export const profile = sqliteTable('profile', {
  id: text('id').primaryKey(),
  startingPoint: text('starting_point', {
    enum: ['new', 'returning', 'sometimes', 'most_weeks'],
  })
    .notNull()
    .default('returning'),
  coachStyle: text('coach_style', { enum: ['neutral', 'masculine', 'feminine'] })
    .notNull()
    .default('neutral'),
  healthStatus: text('health_status', {
    enum: ['unanswered', 'clear', 'see_clinician', 'pregnant', 'postnatal'],
  })
    .notNull()
    .default('unanswered'),
  healthCheckedAt: text('health_checked_at'),
  /** User confirmed a health worker cleared them (A2, A3, A4). */
  clearedByClinician: integer('cleared_by_clinician', { mode: 'boolean' }).notNull().default(false),
  ifThenCue: text('if_then_cue'),
  onboardedAt: text('onboarded_at'),
  ...timestamps,
});

export const goal = sqliteTable('goal', {
  id: text('id').primaryKey(),
  type: text('type', { enum: ['core', 'posture', 'balanced', 'fitness'] }).notNull(),
  priority: integer('priority').notNull().default(1),
  ...timestamps,
});

export const settings = sqliteTable('settings', {
  id: text('id').primaryKey(),
  /** JSON array of ISO weekday numbers, 1 = Monday … 7 = Sunday. */
  daysOfWeek: text('days_of_week').notNull().default('[1,3,5]'),
  /** Local time "HH:MM". */
  trainTime: text('train_time').notNull().default('06:00'),
  sessionMinutes: integer('session_minutes').notNull().default(15),
  /** JSON array: 'none' | 'band' | 'backpack' | 'table' | 'door'. */
  equipment: text('equipment').notNull().default('["none"]'),
  smallSpace: integer('small_space', { mode: 'boolean' }).notNull().default(true),
  noJumping: integer('no_jumping', { mode: 'boolean' }).notNull().default(true),
  remindersOn: integer('reminders_on', { mode: 'boolean' }).notNull().default(false),
  reminderTime: text('reminder_time').notNull().default('05:45'),
  voiceOn: integer('voice_on', { mode: 'boolean' }).notNull().default(false),
  hapticsOn: integer('haptics_on', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

export const exercise = sqliteTable('exercise', {
  /** Stable catalogue ID, e.g. "pull.door_frame_row". Never reused. */
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  pattern: text('pattern', {
    enum: ['push', 'pull', 'squat', 'hinge', 'lunge', 'core', 'carry', 'mobility'],
  }).notNull(),
  level: integer('level').notNull(),
  equipment: text('equipment').notNull().default('["none"]'),
  quiet: integer('quiet', { mode: 'boolean' }).notNull().default(true),
  needsSpace: integer('needs_space', { mode: 'boolean' }).notNull().default(false),
  isHold: integer('is_hold', { mode: 'boolean' }).notNull().default(false),
  unilateral: integer('unilateral', { mode: 'boolean' }).notNull().default(false),
  easierId: text('easier_id'),
  harderId: text('harder_id'),
  /** JSON array of up to 3 short form cues. */
  cues: text('cues').notNull().default('[]'),
  mediaKey: text('media_key'),
  catalogueVersion: integer('catalogue_version').notNull(),
  retired: integer('retired', { mode: 'boolean' }).notNull().default(false),
  ...timestamps,
});

export const plan = sqliteTable('plan', {
  id: text('id').primaryKey(),
  /** ISO date of the Monday this week starts. */
  weekStart: text('week_start').notNull(),
  label: text('label', { enum: ['normal', 'welcome_back', 'fresh_start', 'recharge'] })
    .notNull()
    .default('normal'),
  ...timestamps,
});

export const planDay = sqliteTable('plan_day', {
  id: text('id').primaryKey(),
  planId: text('plan_id')
    .notNull()
    .references(() => plan.id),
  date: text('date').notNull(),
  sessionMinutes: integer('session_minutes').notNull(),
  focus: text('focus').notNull(),
  /** JSON array of { exerciseId, sets, reps?, seconds?, restS, rir, block }. */
  items: text('items').notNull().default('[]'),
  /** JSON array of rule IDs that produced this day ("Why this session?"). */
  firedRules: text('fired_rules').notNull().default('[]'),
  ...timestamps,
});

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  planDayId: text('plan_day_id').references(() => planDay.id),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  minutes: integer('minutes'),
  /** ISO local date the session counts for. */
  date: text('date').notNull().default(''),
  kind: text('kind', { enum: ['planned', 'seven', 'gentle', 'mobility'] }).notNull().default('planned'),
  label: text('label').notNull().default('normal'),
  variant: text('variant', { enum: ['A', 'B'] }),
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
  ...timestamps,
});

export const setLog = sqliteTable('set_log', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => session.id),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercise.id),
  setNo: integer('set_no').notNull(),
  reps: integer('reps'),
  seconds: integer('seconds'),
  swappedFrom: text('swapped_from'),
  ...timestamps,
});

export const feedback = sqliteTable('feedback', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => session.id),
  feeling: text('feeling', { enum: ['easy', 'good', 'hard', 'very_hard'] }),
  pain: text('pain', { enum: ['none', 'sharp', 'cardiac', 'sore', 'tired'] })
    .notNull()
    .default('none'),
  exerciseId: text('exercise_id').references(() => exercise.id),
  bodyArea: text('body_area'),
  ...timestamps,
});

/** Plan-engine progression state (levels, rep targets, avoid list) as JSON. One row, id = 'me'. */
export const trainingState = sqliteTable('training_state', {
  id: text('id').primaryKey(),
  json: text('json').notNull(),
  ...timestamps,
});

export const tables = {
  trainingState,
  profile,
  goal,
  settings,
  exercise,
  plan,
  planDay,
  session,
  setLog,
  feedback,
};
