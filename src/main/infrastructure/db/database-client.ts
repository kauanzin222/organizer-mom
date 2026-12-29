import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import type { DatabaseHealth, MigrationReport } from '@shared/types';

export type DrizzleDatabase = BetterSQLite3Database<typeof schema>;
export type DrizzleTransaction = Parameters<Parameters<DrizzleDatabase['transaction']>[0]>[0];

export class DatabaseClient {
  private sqlite: Database.Database | null = null;
  private db: DrizzleDatabase | null = null;

  constructor(private readonly dbPath: string) {}

  initialize(): void {
    if (this.sqlite !== null && this.db !== null) {
      return;
    }

    if (this.dbPath !== ':memory:') {
      mkdirSync(dirname(this.dbPath), { recursive: true });
    }

    const sqlite = new Database(this.dbPath);
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('synchronous = NORMAL');
    sqlite.pragma('busy_timeout = 5000');

    this.sqlite = sqlite;
    this.db = drizzle(sqlite, { schema });
  }

  getDb(): DrizzleDatabase {
    if (this.db === null) {
      throw new Error('DatabaseClient não inicializado. Chame initialize() antes de usar o banco.');
    }
    return this.db;
  }

  getSqlite(): Database.Database {
    if (this.sqlite === null) {
      throw new Error(
        'DatabaseClient não inicializado. Chame initialize() antes de acessar o SQLite.',
      );
    }
    return this.sqlite;
  }

  getDbPath(): string {
    return this.dbPath;
  }

  transaction<T>(work: (tx: DrizzleTransaction) => T): T {
    return this.getDb().transaction((tx) => work(tx));
  }

  async backupTo(targetPath: string): Promise<void> {
    mkdirSync(dirname(targetPath), { recursive: true });
    await this.getSqlite().backup(targetPath);
  }

  getHealth(migrationReport?: MigrationReport | null): DatabaseHealth {
    const sqlite = this.getSqlite();
    const versionRow = sqlite
      .prepare<[], { version: string }>('SELECT sqlite_version() AS version')
      .get();
    const sqliteVersion = versionRow?.version ?? 'unknown';

    const journalModeRaw = sqlite.pragma('journal_mode', { simple: true });
    const journalMode = String(journalModeRaw ?? 'unknown');

    const fk = sqlite.pragma('foreign_keys', { simple: true });

    const migrationsTable = sqlite
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'",
      )
      .get();

    let appliedMigrationsCount = 0;
    if (migrationsTable !== undefined) {
      const countRow = sqlite
        .prepare<[], { count: number }>('SELECT COUNT(*) AS count FROM "__drizzle_migrations"')
        .get();
      appliedMigrationsCount = countRow?.count ?? 0;
    }

    return {
      status: 'ok',
      sqliteVersion,
      journalMode,
      foreignKeysEnabled: Number(fk) === 1,
      appliedMigrationsCount,
      lastMigrationTag: migrationReport?.lastMigrationTag ?? null,
      preMigrationBackupPath: migrationReport?.backupCreated?.filePath ?? null,
    };
  }

  close(): void {
    if (this.sqlite !== null) {
      if (this.sqlite.open) {
        this.sqlite.close();
      }
      this.sqlite = null;
      this.db = null;
    }
  }
}
