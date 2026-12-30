CREATE TABLE `training_state` (
	`id` text PRIMARY KEY NOT NULL,
	`json` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
ALTER TABLE `profile` ADD `cleared_by_clinician` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `session` ADD `date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `session` ADD `label` text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `session` ADD `variant` text;