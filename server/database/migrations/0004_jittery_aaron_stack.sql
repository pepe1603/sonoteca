CREATE TABLE `favorite_songs` (
	`song_id` text PRIMARY KEY NOT NULL,
	`added_at` integer NOT NULL,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade
);
