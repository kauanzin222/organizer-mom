CREATE TABLE `banks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color_token` text NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "chk_banks_name_not_empty" CHECK(length(trim(name)) > 0),
	CONSTRAINT "chk_banks_color_token" CHECK(color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `banks_name_unique` ON `banks` (`name`);--> statement-breakpoint
CREATE TABLE `bill_series` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`kind` text NOT NULL,
	`category_id` integer NOT NULL,
	`bank_id` integer,
	`default_amount_cents` integer NOT NULL,
	`due_day` integer NOT NULL,
	`total_installments` integer,
	`start_installment` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`bank_id`) REFERENCES `banks`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "chk_bill_series_kind" CHECK(kind IN ('installment', 'recurring')),
	CONSTRAINT "chk_bill_series_default_amount_cents" CHECK(default_amount_cents >= 0),
	CONSTRAINT "chk_bill_series_due_day" CHECK(due_day BETWEEN 1 AND 31),
	CONSTRAINT "chk_bill_series_is_active" CHECK(is_active IN (0, 1)),
	CONSTRAINT "chk_bill_series_installments_consistency" CHECK((kind = 'installment' AND total_installments IS NOT NULL AND total_installments >= 2 AND start_installment IS NOT NULL AND start_installment BETWEEN 1 AND total_installments) OR (kind = 'recurring' AND total_installments IS NULL AND start_installment IS NULL))
);
--> statement-breakpoint
CREATE INDEX `idx_bill_series_active_kind` ON `bill_series` (`is_active`,`kind`);--> statement-breakpoint
CREATE TABLE `bills` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`series_id` integer,
	`title` text NOT NULL,
	`category_id` integer NOT NULL,
	`bank_id` integer,
	`amount_cents` integer NOT NULL,
	`due_date` text NOT NULL,
	`reference_month` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`paid_at` text,
	`installment_number` integer,
	`total_installments` integer,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`series_id`) REFERENCES `bill_series`(`id`) ON UPDATE cascade ON DELETE set null,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`bank_id`) REFERENCES `banks`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "chk_bills_amount_cents" CHECK(amount_cents >= 0),
	CONSTRAINT "chk_bills_status" CHECK(status IN ('pending', 'paid')),
	CONSTRAINT "chk_bills_paid_at_consistency" CHECK((status = 'paid' AND paid_at IS NOT NULL) OR (status = 'pending' AND paid_at IS NULL)),
	CONSTRAINT "chk_bills_installment_consistency" CHECK((installment_number IS NULL AND total_installments IS NULL) OR (installment_number IS NOT NULL AND total_installments IS NOT NULL AND installment_number BETWEEN 1 AND total_installments))
);
--> statement-breakpoint
CREATE INDEX `idx_bills_month_status` ON `bills` (`reference_month`,`status`);--> statement-breakpoint
CREATE INDEX `idx_bills_due_date` ON `bills` (`due_date`);--> statement-breakpoint
CREATE INDEX `idx_bills_category_month` ON `bills` (`category_id`,`reference_month`);--> statement-breakpoint
CREATE INDEX `idx_bills_series_id` ON `bills` (`series_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_bills_series_installment` ON `bills` (`series_id`,`installment_number`) WHERE series_id IS NOT NULL AND installment_number IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_bills_series_month` ON `bills` (`series_id`,`reference_month`) WHERE series_id IS NOT NULL AND installment_number IS NULL;--> statement-breakpoint
CREATE TABLE `card_invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`credit_card_id` integer NOT NULL,
	`reference_month` text NOT NULL,
	`closing_date` text NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`paid_at` text,
	`paid_bank_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`credit_card_id`) REFERENCES `credit_cards`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`paid_bank_id`) REFERENCES `banks`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "chk_card_invoices_status" CHECK(status IN ('open', 'closed', 'paid')),
	CONSTRAINT "chk_card_invoices_paid_consistency" CHECK((status = 'paid' AND paid_at IS NOT NULL) OR (status IN ('open', 'closed') AND paid_at IS NULL AND paid_bank_id IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_card_invoices_card_month` ON `card_invoices` (`credit_card_id`,`reference_month`);--> statement-breakpoint
CREATE INDEX `idx_card_invoices_month_status` ON `card_invoices` (`reference_month`,`status`);--> statement-breakpoint
CREATE TABLE `card_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoice_id` integer NOT NULL,
	`category_id` integer NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`transaction_date` text NOT NULL,
	`is_generic_other` integer DEFAULT false NOT NULL,
	`installment_group_id` text,
	`installment_number` integer,
	`total_installments` integer,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `card_invoices`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "chk_card_transactions_amount_cents" CHECK(amount_cents > 0),
	CONSTRAINT "chk_card_transactions_is_generic_other" CHECK(is_generic_other IN (0, 1)),
	CONSTRAINT "chk_card_transactions_installments_consistency" CHECK((installment_number IS NULL AND total_installments IS NULL) OR (installment_number IS NOT NULL AND total_installments IS NOT NULL AND installment_number >= 1 AND total_installments >= 2 AND installment_number <= total_installments))
);
--> statement-breakpoint
CREATE INDEX `idx_card_transactions_invoice` ON `card_transactions` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `idx_card_transactions_category` ON `card_transactions` (`category_id`);--> statement-breakpoint
CREATE INDEX `idx_card_transactions_installment_group` ON `card_transactions` (`installment_group_id`) WHERE installment_group_id IS NOT NULL;--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color_token` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "chk_categories_is_default" CHECK(is_default IN (0, 1)),
	CONSTRAINT "chk_categories_color_token" CHECK(color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_categories_group_name` ON `categories` (`group_id`,`name`);--> statement-breakpoint
CREATE TABLE `credit_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`bank_id` integer,
	`closing_day` integer NOT NULL,
	`due_day` integer NOT NULL,
	`limit_cents` integer,
	`color_token` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`bank_id`) REFERENCES `banks`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "chk_credit_cards_closing_day" CHECK(closing_day BETWEEN 1 AND 31),
	CONSTRAINT "chk_credit_cards_due_day" CHECK(due_day BETWEEN 1 AND 31),
	CONSTRAINT "chk_credit_cards_limit_cents" CHECK(limit_cents IS NULL OR limit_cents >= 0),
	CONSTRAINT "chk_credit_cards_color_token" CHECK(color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')),
	CONSTRAINT "chk_credit_cards_is_active" CHECK(is_active IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `credit_cards_name_unique` ON `credit_cards` (`name`);--> statement-breakpoint
CREATE TABLE `fuel_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`date` text NOT NULL,
	`reference_month` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`payment_method` text NOT NULL,
	`credit_card_id` integer,
	`card_transaction_id` integer,
	`bill_id` integer,
	`bank_id` integer,
	`station` text,
	`liters` real,
	`odometer_km` integer,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`credit_card_id`) REFERENCES `credit_cards`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`card_transaction_id`) REFERENCES `card_transactions`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`bill_id`) REFERENCES `bills`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`bank_id`) REFERENCES `banks`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "chk_fuel_logs_amount_cents" CHECK(amount_cents > 0),
	CONSTRAINT "chk_fuel_logs_payment_method" CHECK(payment_method IN ('credit_card', 'pix', 'debit', 'cash', 'boleto')),
	CONSTRAINT "chk_fuel_logs_liters" CHECK(liters IS NULL OR liters > 0),
	CONSTRAINT "chk_fuel_logs_odometer_km" CHECK(odometer_km IS NULL OR odometer_km >= 0),
	CONSTRAINT "chk_fuel_logs_payment_exclusivity" CHECK((payment_method = 'credit_card' AND credit_card_id IS NOT NULL AND card_transaction_id IS NOT NULL AND bill_id IS NULL) OR (payment_method = 'boleto' AND bill_id IS NOT NULL AND credit_card_id IS NULL AND card_transaction_id IS NULL) OR (payment_method IN ('pix', 'debit', 'cash') AND credit_card_id IS NULL AND card_transaction_id IS NULL AND bill_id IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fuel_logs_card_transaction_id_unique` ON `fuel_logs` (`card_transaction_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `fuel_logs_bill_id_unique` ON `fuel_logs` (`bill_id`);--> statement-breakpoint
CREATE INDEX `idx_fuel_logs_month_category` ON `fuel_logs` (`reference_month`,`category_id`);--> statement-breakpoint
CREATE INDEX `idx_fuel_logs_month_direct` ON `fuel_logs` (`reference_month`,`category_id`) WHERE card_transaction_id IS NULL AND bill_id IS NULL;--> statement-breakpoint
CREATE INDEX `idx_fuel_logs_date` ON `fuel_logs` (`date`);--> statement-breakpoint
CREATE TABLE `groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`color_token` text NOT NULL,
	`icon` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "chk_groups_is_default" CHECK(is_default IN (0, 1)),
	CONSTRAINT "chk_groups_color_token" CHECK(color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `groups_name_unique` ON `groups` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `groups_slug_unique` ON `groups` (`slug`);