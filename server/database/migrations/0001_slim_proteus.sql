CREATE TABLE `genres` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `genres_normalized_name_unique` ON `genres` (`normalized_name`);--> statement-breakpoint
CREATE TABLE `song_genres` (
	`song_id` text NOT NULL,
	`genre_id` text NOT NULL,
	PRIMARY KEY(`song_id`, `genre_id`),
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`genre_id`) REFERENCES `genres`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audio_files_path_unique` ON `audio_files` (`path`);--> statement-breakpoint
ALTER TABLE `songs` DROP COLUMN `genre`;