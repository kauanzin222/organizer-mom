import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { BackupResult, MigrationReport } from '@shared/types';
import type { BackupService } from '@main/application/backup.service';
import type { DatabaseClient } from './database-client';

interface JournalEntry {
  tag: string;
}

function parseJournalEntries(raw: unknown): JournalEntry[] {
  if (typeof raw !== 'object' || raw === null || !('entries' in raw)) {
    return [];
  }

  const candidate = (raw as { entries?: unknown }).entries;
  if (!Array.isArray(candidate)) {
    return [];
  }

  const entries: JournalEntry[] = [];
  for (const item of candidate) {
    if (
      typeof item === 'object' &&
      item !== null &&
      'tag' in item &&
      typeof (item as { tag?: unknown }).tag === 'string'
    ) {
      entries.push({ tag: (item as { tag: string }).tag });
    }
  }

  return entries;
}

export class MigrationRunner {
  constructor(
    private readonly dbClient: DatabaseClient,
    private readonly backupService: BackupService,
    private readonly migrationsFolder: string,
  ) {}

  private readJournalEntries(): JournalEntry[] {
    const journalPath = join(this.migrationsFolder, 'meta', '_journal.json');
    if (!existsSync(journalPath)) {
      throw new Error(`Drizzle migrations journal not found at: ${journalPath}`);
    }

    const content = readFileSync(journalPath, 'utf-8');
    const parsed: unknown = JSON.parse(content);
    return parseJournalEntries(parsed);
  }

  private getAppliedMigrationsCount(): number {
    const sqlite = this.dbClient.getSqlite();
    const migrationsTable = sqlite
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'",
      )
      .get();

    if (migrationsTable === undefined) {
      return 0;
    }

    const countRow = sqlite
      .prepare<[], { count: number }>('SELECT COUNT(*) AS count FROM "__drizzle_migrations"')
      .get();
    return countRow?.count ?? 0;
  }

  private hasExistingUserData(): boolean {
    const sqlite = this.dbClient.getSqlite();
    const row = sqlite
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
      )
      .get();
    return row !== undefined;
  }

  hasPendingMigrations(): boolean {
    const journalEntries = this.readJournalEntries();
    return this.getAppliedMigrationsCount() < journalEntries.length;
  }

  async runPendingMigrations(versionTag: string): Promise<MigrationReport> {
    const journalEntries = this.readJournalEntries();
    const lastEntry =
      journalEntries.length > 0 ? journalEntries[journalEntries.length - 1] : undefined;
    const lastTag = lastEntry?.tag ?? null;
    const beforeCount = this.getAppliedMigrationsCount();

    if (beforeCount >= journalEntries.length) {
      return {
        appliedCount: 0,
        totalApplied: beforeCount,
        lastMigrationTag: lastTag,
        backupCreated: null,
      };
    }

    let backupCreated: BackupResult | null = null;
    if (this.hasExistingUserData()) {
      backupCreated = await this.backupService.createPreMigrationBackup(versionTag);
      await this.backupService.pruneOldAutoBackups(10);
    }

    migrate(this.dbClient.getDb(), { migrationsFolder: this.migrationsFolder });

    const afterCount = this.getAppliedMigrationsCount();
    return {
      appliedCount: Math.max(0, afterCount - beforeCount),
      totalApplied: afterCount,
      lastMigrationTag: lastTag,
      backupCreated,
    };
  }
}
