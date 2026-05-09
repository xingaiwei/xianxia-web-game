CREATE TABLE `owned_outfits` (
	`character_id` integer NOT NULL,
	`config_id` text NOT NULL,
	`acquired_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `config_id`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `owned_mounts` (
	`character_id` integer NOT NULL,
	`config_id` text NOT NULL,
	`acquired_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `config_id`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `owned_pets` (
	`character_id` integer NOT NULL,
	`config_id` text NOT NULL,
	`acquired_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `config_id`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
