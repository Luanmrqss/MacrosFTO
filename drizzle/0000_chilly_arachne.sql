CREATE TABLE `custom_foods` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`serving_size` real,
	`serving_unit` text DEFAULT 'g',
	`image_url` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `custom_meal_ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`custom_meal_id` text NOT NULL,
	`food_id` text NOT NULL,
	`amount_grams` real NOT NULL,
	FOREIGN KEY (`custom_meal_id`) REFERENCES `custom_meals`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`food_id`) REFERENCES `custom_foods`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `custom_meals` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `diary_eaten_foods` (
	`id` text PRIMARY KEY NOT NULL,
	`diary_date` text NOT NULL,
	`meal_category_id` text NOT NULL,
	`food_name` text NOT NULL,
	`amount_grams` real NOT NULL,
	`calories_per_100` real NOT NULL,
	`protein_per_100` real NOT NULL,
	`carbs_per_100` real NOT NULL,
	`fat_per_100` real NOT NULL,
	`serving_size` real,
	`serving_unit` text,
	`food_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`diary_date`) REFERENCES `diary_logs`(`date`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`meal_category_id`) REFERENCES `meal_categories`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`food_id`) REFERENCES `custom_foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `diary_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`diary_date` text NOT NULL,
	`name` text NOT NULL,
	`calories` real NOT NULL,
	FOREIGN KEY (`diary_date`) REFERENCES `diary_logs`(`date`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `diary_logs` (
	`date` text PRIMARY KEY NOT NULL,
	`water_intake` integer DEFAULT 0,
	`target_calories` real NOT NULL,
	`target_protein` real NOT NULL,
	`target_carbs` real NOT NULL,
	`target_fat` real NOT NULL,
	`target_water` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `meal_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`icon` text NOT NULL,
	`display_order` integer NOT NULL,
	`is_active` integer DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_settings_key_unique` ON `user_settings` (`key`);--> statement-breakpoint
CREATE TABLE `weight_history` (
	`date` text PRIMARY KEY NOT NULL,
	`weight_kg` real NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
