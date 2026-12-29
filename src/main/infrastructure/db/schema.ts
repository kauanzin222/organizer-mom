import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const COLOR_TOKEN_ENUM = [
  'blue',
  'amber',
  'emerald',
  'rose',
  'violet',
  'slate',
  'cyan',
  'orange',
] as const;

const BILL_SERIES_KIND_ENUM = ['installment', 'recurring'] as const;
const BILL_STATUS_ENUM = ['pending', 'paid'] as const;
const CARD_INVOICE_STATUS_ENUM = ['open', 'closed', 'paid'] as const;
const FUEL_PAYMENT_METHOD_ENUM = ['credit_card', 'pix', 'debit', 'cash', 'boleto'] as const;

export const groups = sqliteTable(
  'groups',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull().unique(),
    slug: text('slug').notNull().unique(),
    colorToken: text('color_token', { enum: COLOR_TOKEN_ENUM }).notNull(),
    icon: text('icon').notNull(),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  () => [
    check('chk_groups_is_default', sql`is_default IN (0, 1)`),
    check(
      'chk_groups_color_token',
      sql`color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')`,
    ),
  ],
);

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    groupId: integer('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    name: text('name').notNull(),
    icon: text('icon').notNull(),
    colorToken: text('color_token', { enum: COLOR_TOKEN_ENUM }).notNull(),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_categories_group_name').on(table.groupId, table.name),
    check('chk_categories_is_default', sql`is_default IN (0, 1)`),
    check(
      'chk_categories_color_token',
      sql`color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')`,
    ),
  ],
);

export const banks = sqliteTable(
  'banks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull().unique(),
    colorToken: text('color_token', { enum: COLOR_TOKEN_ENUM }).notNull(),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  () => [
    check('chk_banks_name_not_empty', sql`length(trim(name)) > 0`),
    check(
      'chk_banks_color_token',
      sql`color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')`,
    ),
  ],
);

export const billSeries = sqliteTable(
  'bill_series',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    title: text('title').notNull(),
    kind: text('kind', { enum: BILL_SERIES_KIND_ENUM }).notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    bankId: integer('bank_id').references(() => banks.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    defaultAmountCents: integer('default_amount_cents').notNull(),
    dueDay: integer('due_day').notNull(),
    totalInstallments: integer('total_installments'),
    startInstallment: integer('start_installment'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_bill_series_active_kind').on(table.isActive, table.kind),
    check('chk_bill_series_kind', sql`kind IN ('installment', 'recurring')`),
    check('chk_bill_series_default_amount_cents', sql`default_amount_cents >= 0`),
    check('chk_bill_series_due_day', sql`due_day BETWEEN 1 AND 31`),
    check('chk_bill_series_is_active', sql`is_active IN (0, 1)`),
    check(
      'chk_bill_series_installments_consistency',
      sql`(kind = 'installment' AND total_installments IS NOT NULL AND total_installments >= 2 AND start_installment IS NOT NULL AND start_installment BETWEEN 1 AND total_installments) OR (kind = 'recurring' AND total_installments IS NULL AND start_installment IS NULL)`,
    ),
  ],
);

export const bills = sqliteTable(
  'bills',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    seriesId: integer('series_id').references(() => billSeries.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    title: text('title').notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    bankId: integer('bank_id').references(() => banks.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    amountCents: integer('amount_cents').notNull(),
    dueDate: text('due_date').notNull(),
    referenceMonth: text('reference_month').notNull(),
    status: text('status', { enum: BILL_STATUS_ENUM }).notNull().default('pending'),
    paidAt: text('paid_at'),
    installmentNumber: integer('installment_number'),
    totalInstallments: integer('total_installments'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_bills_month_status').on(table.referenceMonth, table.status),
    index('idx_bills_due_date').on(table.dueDate),
    index('idx_bills_category_month').on(table.categoryId, table.referenceMonth),
    index('idx_bills_series_id').on(table.seriesId),
    uniqueIndex('uq_bills_series_installment')
      .on(table.seriesId, table.installmentNumber)
      .where(sql`series_id IS NOT NULL AND installment_number IS NOT NULL`),
    uniqueIndex('uq_bills_series_month')
      .on(table.seriesId, table.referenceMonth)
      .where(sql`series_id IS NOT NULL AND installment_number IS NULL`),
    check('chk_bills_amount_cents', sql`amount_cents >= 0`),
    check('chk_bills_status', sql`status IN ('pending', 'paid')`),
    check(
      'chk_bills_paid_at_consistency',
      sql`(status = 'paid' AND paid_at IS NOT NULL) OR (status = 'pending' AND paid_at IS NULL)`,
    ),
    check(
      'chk_bills_installment_consistency',
      sql`(installment_number IS NULL AND total_installments IS NULL) OR (installment_number IS NOT NULL AND total_installments IS NOT NULL AND installment_number BETWEEN 1 AND total_installments)`,
    ),
  ],
);

export const creditCards = sqliteTable(
  'credit_cards',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull().unique(),
    bankId: integer('bank_id').references(() => banks.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    closingDay: integer('closing_day').notNull(),
    dueDay: integer('due_day').notNull(),
    limitCents: integer('limit_cents'),
    colorToken: text('color_token', { enum: COLOR_TOKEN_ENUM }).notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  () => [
    check('chk_credit_cards_closing_day', sql`closing_day BETWEEN 1 AND 31`),
    check('chk_credit_cards_due_day', sql`due_day BETWEEN 1 AND 31`),
    check('chk_credit_cards_limit_cents', sql`limit_cents IS NULL OR limit_cents >= 0`),
    check(
      'chk_credit_cards_color_token',
      sql`color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')`,
    ),
    check('chk_credit_cards_is_active', sql`is_active IN (0, 1)`),
  ],
);

export const cardInvoices = sqliteTable(
  'card_invoices',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    creditCardId: integer('credit_card_id')
      .notNull()
      .references(() => creditCards.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    referenceMonth: text('reference_month').notNull(),
    closingDate: text('closing_date').notNull(),
    dueDate: text('due_date').notNull(),
    status: text('status', { enum: CARD_INVOICE_STATUS_ENUM }).notNull().default('open'),
    paidAt: text('paid_at'),
    paidBankId: integer('paid_bank_id').references(() => banks.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_card_invoices_card_month').on(table.creditCardId, table.referenceMonth),
    index('idx_card_invoices_month_status').on(table.referenceMonth, table.status),
    check('chk_card_invoices_status', sql`status IN ('open', 'closed', 'paid')`),
    check(
      'chk_card_invoices_paid_consistency',
      sql`(status = 'paid' AND paid_at IS NOT NULL) OR (status IN ('open', 'closed') AND paid_at IS NULL AND paid_bank_id IS NULL)`,
    ),
  ],
);

export const cardTransactions = sqliteTable(
  'card_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => cardInvoices.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    description: text('description').notNull(),
    amountCents: integer('amount_cents').notNull(),
    transactionDate: text('transaction_date').notNull(),
    isGenericOther: integer('is_generic_other', { mode: 'boolean' }).notNull().default(false),
    installmentGroupId: text('installment_group_id'),
    installmentNumber: integer('installment_number'),
    totalInstallments: integer('total_installments'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_card_transactions_invoice').on(table.invoiceId),
    index('idx_card_transactions_category').on(table.categoryId),
    index('idx_card_transactions_installment_group')
      .on(table.installmentGroupId)
      .where(sql`installment_group_id IS NOT NULL`),
    check('chk_card_transactions_amount_cents', sql`amount_cents > 0`),
    check('chk_card_transactions_is_generic_other', sql`is_generic_other IN (0, 1)`),
    check(
      'chk_card_transactions_installments_consistency',
      sql`(installment_number IS NULL AND total_installments IS NULL) OR (installment_number IS NOT NULL AND total_installments IS NOT NULL AND installment_number >= 1 AND total_installments >= 2 AND installment_number <= total_installments)`,
    ),
  ],
);

export const fuelLogs = sqliteTable(
  'fuel_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    date: text('date').notNull(),
    referenceMonth: text('reference_month').notNull(),
    amountCents: integer('amount_cents').notNull(),
    paymentMethod: text('payment_method', { enum: FUEL_PAYMENT_METHOD_ENUM }).notNull(),
    creditCardId: integer('credit_card_id').references(() => creditCards.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    cardTransactionId: integer('card_transaction_id')
      .unique()
      .references(() => cardTransactions.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    billId: integer('bill_id')
      .unique()
      .references(() => bills.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    bankId: integer('bank_id').references(() => banks.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    station: text('station'),
    liters: real('liters'),
    odometerKm: integer('odometer_km'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_fuel_logs_month_category').on(table.referenceMonth, table.categoryId),
    index('idx_fuel_logs_month_direct')
      .on(table.referenceMonth, table.categoryId)
      .where(sql`card_transaction_id IS NULL AND bill_id IS NULL`),
    index('idx_fuel_logs_date').on(table.date),
    check('chk_fuel_logs_amount_cents', sql`amount_cents > 0`),
    check(
      'chk_fuel_logs_payment_method',
      sql`payment_method IN ('credit_card', 'pix', 'debit', 'cash', 'boleto')`,
    ),
    check('chk_fuel_logs_liters', sql`liters IS NULL OR liters > 0`),
    check('chk_fuel_logs_odometer_km', sql`odometer_km IS NULL OR odometer_km >= 0`),
    check(
      'chk_fuel_logs_payment_exclusivity',
      sql`(payment_method = 'credit_card' AND credit_card_id IS NOT NULL AND card_transaction_id IS NOT NULL AND bill_id IS NULL) OR (payment_method = 'boleto' AND bill_id IS NOT NULL AND credit_card_id IS NULL AND card_transaction_id IS NULL) OR (payment_method IN ('pix', 'debit', 'cash') AND credit_card_id IS NULL AND card_transaction_id IS NULL AND bill_id IS NULL)`,
    ),
  ],
);

export type GroupRow = typeof groups.$inferSelect;
export type NewGroupRow = typeof groups.$inferInsert;
export type CategoryRow = typeof categories.$inferSelect;
export type NewCategoryRow = typeof categories.$inferInsert;
export type BankRow = typeof banks.$inferSelect;
export type NewBankRow = typeof banks.$inferInsert;
export type BillSeriesRow = typeof billSeries.$inferSelect;
export type NewBillSeriesRow = typeof billSeries.$inferInsert;
export type BillRow = typeof bills.$inferSelect;
export type NewBillRow = typeof bills.$inferInsert;
export type CreditCardRow = typeof creditCards.$inferSelect;
export type NewCreditCardRow = typeof creditCards.$inferInsert;
export type CardInvoiceRow = typeof cardInvoices.$inferSelect;
export type NewCardInvoiceRow = typeof cardInvoices.$inferInsert;
export type CardTransactionRow = typeof cardTransactions.$inferSelect;
export type NewCardTransactionRow = typeof cardTransactions.$inferInsert;
export type FuelLogRow = typeof fuelLogs.$inferSelect;
export type NewFuelLogRow = typeof fuelLogs.$inferInsert;
