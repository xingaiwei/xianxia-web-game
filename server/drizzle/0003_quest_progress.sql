CREATE TABLE `quest_progress` (
	`character_id` integer NOT NULL,
	`quest_id` text NOT NULL,
	`status` text NOT NULL,
	`step_index` integer NOT NULL,
	`counter` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `quest_id`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
