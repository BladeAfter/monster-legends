CREATE TABLE IF NOT EXISTS `islands` (
	`owner` text NOT NULL,
	`island` text NOT NULL,
	`version` integer NOT NULL,
	`data` text NOT NULL,
	`before_migration` text,
	PRIMARY KEY(`owner`, `island`)
);

CREATE TABLE IF NOT EXISTS `arena_entries` (
	`owner` text NOT NULL,
	`arena` text NOT NULL,
	`season` text NOT NULL,
	`tag` text NOT NULL,
	`lineup` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`points` integer DEFAULT 1000 NOT NULL,
	`wins` integer DEFAULT 0 NOT NULL,
	`losses` integer DEFAULT 0 NOT NULL,
	`attacks` integer DEFAULT 0 NOT NULL,
	`claimed` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner`, `arena`, `season`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `unique_tag` ON `arena_entries` (`tag`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `player_ranks` ON `arena_entries` (`arena`,`season`,`points`,`wins`,`tag`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `arena_results` (
	`duel` text PRIMARY KEY NOT NULL,
	`attacker` text NOT NULL,
	`defender` text NOT NULL,
	`delta` integer NOT NULL,
	`resigned` integer NOT NULL,
	`stamp` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `attack_log` ON `arena_results` (`attacker`,`stamp`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `defense_log` ON `arena_results` (`defender`,`stamp`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `rematch` ON `arena_results` (`attacker`,`defender`,`stamp`);