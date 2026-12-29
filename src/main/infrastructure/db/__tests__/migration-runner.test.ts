import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BackupService } from '@main/application/backup.service';
import { StorageService } from '@main/application/storage.service';
import { DatabaseClient } from '@main/infrastructure/db/database-client';
import { MigrationRunner } from '@main/infrastructure/db/migration-runner';

const REAL_MIGRATIONS_DIR = resolve(process.cwd(), 'drizzle');

const EXPECTED_TABLES = [
  'groups',
  'categories',
  'banks',
  'bill_series',
  'bills',
  'credit_cards',
  'card_invoices',
  'card_transactions',
  'fuel_logs',
] as const;

interface DrizzleJournalEntry {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface DrizzleJournal {
  version: string;
  dialect: string;
  entries: DrizzleJournalEntry[];
}

function isDrizzleJournal(value: unknown): value is DrizzleJournal {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as {
    version?: unknown;
    dialect?: unknown;
    entries?: unknown;
  };

  return (
    typeof candidate.version === 'string' &&
    typeof candidate.dialect === 'string' &&
    Array.isArray(candidate.entries)
  );
}

describe('MigrationRunner, DatabaseClient, BackupService e StorageService', () => {
  let tempRootDir: string;
  let userDataDir: string;
  let storageService: StorageService;
  let dbClient: DatabaseClient;
  let backupService: BackupService;
  let migrationRunner: MigrationRunner;

  beforeEach(() => {
    tempRootDir = mkdtempSync(join(tmpdir(), 'organizer-mom-db-test-'));
    userDataDir = join(tempRootDir, 'userData');
    storageService = new StorageService(userDataDir);
    dbClient = new DatabaseClient(storageService.getDatabasePath());
    dbClient.initialize();
    backupService = new BackupService(dbClient, storageService);
    migrationRunner = new MigrationRunner(dbClient, backupService, REAL_MIGRATIONS_DIR);
  });

  afterEach(() => {
    dbClient.close();
    if (existsSync(tempRootDir)) {
      rmSync(tempRootDir, { recursive: true, force: true });
    }
  });

  it('cria o banco em userData/data/organizer-mom.db no primeiro boot com as 9 tabelas e pragmas corretos', async () => {
    const expectedDbPath = join(userDataDir, 'data', 'organizer-mom.db');
    expect(storageService.getDatabasePath()).toBe(expectedDbPath);
    expect(existsSync(expectedDbPath)).toBe(true);

    const report = await migrationRunner.runPendingMigrations('0.1.0');
    expect(report.appliedCount).toBeGreaterThanOrEqual(1);
    expect(report.backupCreated).toBeNull();

    const tableRows = dbClient
      .getSqlite()
      .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all();
    const tableNames = new Set(tableRows.map((row) => row.name));

    for (const expectedTable of EXPECTED_TABLES) {
      expect(tableNames.has(expectedTable)).toBe(true);
    }

    const health = dbClient.getHealth(report);
    expect(health.status).toBe('ok');
    expect(health.foreignKeysEnabled).toBe(true);
    expect(health.journalMode).toBe('wal');
    expect(health.appliedMigrationsCount).toBeGreaterThanOrEqual(1);
    expect(health.lastMigrationTag).toBe(report.lastMigrationTag);
  });

  it('impõe constraints CHECK críticas do DER em groups.color_token e fuel_logs anti-contagem dupla', async () => {
    await migrationRunner.runPendingMigrations('0.1.0');

    const sqlite = dbClient.getSqlite();
    const now = '2026-12-29T12:00:00.000Z';

    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO groups (name, slug, color_token, icon, is_default, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('Grupo Inválido', 'grupo-invalido', 'neon-pink', 'home', 0, now, now);
    }).toThrow(/CHECK constraint failed/i);

    const groupInsert = sqlite
      .prepare(
        `INSERT INTO groups (name, slug, color_token, icon, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('Caminhão', 'caminhao', 'blue', 'truck', 1, now, now);

    const categoryInsert = sqlite
      .prepare(
        `INSERT INTO categories (group_id, name, icon, color_token, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(Number(groupInsert.lastInsertRowid), 'Diesel', 'fuel', 'amber', 1, now, now);

    const cardInsert = sqlite
      .prepare(
        `INSERT INTO credit_cards (name, bank_id, closing_day, due_day, limit_cents, color_token, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('Ourocard BB', null, 5, 12, 500000, 'amber', 1, now, now);

    const categoryId = Number(categoryInsert.lastInsertRowid);
    const creditCardId = Number(cardInsert.lastInsertRowid);

    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO fuel_logs (
             category_id, date, reference_month, amount_cents, payment_method,
             credit_card_id, card_transaction_id, bill_id, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          categoryId,
          '2026-12-18',
          '2026-12',
          85000,
          'credit_card',
          creditCardId,
          null,
          null,
          now,
          now,
        );
    }).toThrow(/CHECK constraint failed/i);

    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO fuel_logs (
             category_id, date, reference_month, amount_cents, payment_method,
             credit_card_id, card_transaction_id, bill_id, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(categoryId, '2026-12-18', '2026-12', 42000, 'pix', null, null, null, now, now);
    }).not.toThrow();
  });

  it('mantém idempotência ao executar runPendingMigrations novamente sem pendências', async () => {
    const firstReport = await migrationRunner.runPendingMigrations('0.1.0');
    expect(firstReport.appliedCount).toBeGreaterThanOrEqual(1);
    expect(migrationRunner.hasPendingMigrations()).toBe(false);

    const secondReport = await migrationRunner.runPendingMigrations('0.1.0');
    expect(secondReport.appliedCount).toBe(0);
    expect(secondReport.backupCreated).toBeNull();
    expect(secondReport.totalApplied).toBe(firstReport.totalApplied);
  });

  it('cria backup automático pré-migration ao aplicar nova migration e retorna métricas reais no StorageService', async () => {
    await migrationRunner.runPendingMigrations('0.1.0');

    const now = '2026-12-29T12:00:00.000Z';
    dbClient
      .getSqlite()
      .prepare(
        `INSERT INTO groups (name, slug, color_token, icon, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('Casa', 'casa', 'emerald', 'home', 1, now, now);

    const tempMigrationsDir = join(tempRootDir, 'drizzle-with-upgrade');
    mkdirSync(tempMigrationsDir, { recursive: true });
    cpSync(REAL_MIGRATIONS_DIR, tempMigrationsDir, { recursive: true });

    const journalPath = join(tempMigrationsDir, 'meta', '_journal.json');
    const parsedJournal: unknown = JSON.parse(readFileSync(journalPath, 'utf-8'));
    if (!isDrizzleJournal(parsedJournal)) {
      throw new Error('Formato inesperado em drizzle/meta/_journal.json');
    }

    const lastEntry = parsedJournal.entries[parsedJournal.entries.length - 1];
    if (lastEntry === undefined) {
      throw new Error('Journal de migrations do repositório não contém entradas.');
    }

    const nextMigrationTag = '0001_test_noop';
    parsedJournal.entries.push({
      idx: lastEntry.idx + 1,
      version: lastEntry.version,
      when: lastEntry.when + 1000,
      tag: nextMigrationTag,
      breakpoints: true,
    });

    writeFileSync(journalPath, `${JSON.stringify(parsedJournal, null, 2)}\n`, 'utf-8');
    writeFileSync(
      join(tempMigrationsDir, `${nextMigrationTag}.sql`),
      'CREATE INDEX idx_test_banks_created_at ON banks(created_at);\n',
      'utf-8',
    );

    const upgradeRunner = new MigrationRunner(dbClient, backupService, tempMigrationsDir);
    expect(upgradeRunner.hasPendingMigrations()).toBe(true);

    const upgradeReport = await upgradeRunner.runPendingMigrations('0.2.0');
    expect(upgradeReport.appliedCount).toBe(1);
    expect(upgradeReport.lastMigrationTag).toBe(nextMigrationTag);
    expect(upgradeReport.backupCreated).not.toBeNull();

    if (upgradeReport.backupCreated === null) {
      throw new Error('Backup pré-migration esperado não foi criado.');
    }

    expect(existsSync(upgradeReport.backupCreated.filePath)).toBe(true);
    expect(upgradeReport.backupCreated.filePath.startsWith(storageService.getBackupsDir())).toBe(
      true,
    );
    expect(upgradeReport.backupCreated.sizeBytes).toBeGreaterThan(0);

    const createdIndex = dbClient
      .getSqlite()
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_test_banks_created_at'",
      )
      .get();
    expect(createdIndex?.name).toBe('idx_test_banks_created_at');

    const storageInfo = await storageService.getStorageInfo(dbClient);
    expect(storageInfo.dbSizeBytes).toBeGreaterThan(0);
    expect(storageInfo.totalRecords).toBe(1);
    expect(storageInfo.tableCounts.groups).toBe(1);
    expect(storageInfo.autoBackupCount).toBe(1);
    expect(typeof storageInfo.freeDiskBytes).toBe('number');
    expect(storageInfo.freeDiskBytes ?? 0).toBeGreaterThan(0);
  });
});
