CREATE TABLE `vector_build` (
	`id` integer PRIMARY KEY,
	`segment` text NOT NULL,
	`builtAt` integer NOT NULL,
	`through` integer NOT NULL,
	`centroids` blob NOT NULL,
	`assigned` blob NOT NULL,
	`next` integer NOT NULL
);
