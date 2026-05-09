CREATE TABLE `battle_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`character_id` integer NOT NULL,
	`monster_id` text NOT NULL,
	`status` text NOT NULL,
	`state_json` text NOT NULL,
	`reward_json` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
