import { mkdir, readdir, stat, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import type { StorageInfo, TableRecordCounts } from '@shared/types';
import type { DatabaseClient } from '@main/infrastructure/db/database-client';

export const LOW_DISK_SPACE_THRESHOLD_BYTES = 500 * 1024 * 1024;

const AUTO_BACKUP_PREFIX = 'pre-migration-';
const AUTO_BACKUP_SUFFIX = '.db';

const TRACKED_TABLES: ReadonlyArray<keyof TableRecordCounts> = [
  'groups',
  'categories',
  'banks',
  'bill_series',
  'bills',
  'credit_cards',
  'card_invoices',
  'card_transactions',
  'fuel_logs',
];

function isNodeErrorWithCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

function createEmptyTableCounts(): TableRecordCounts {
  return {
    groups: 0,
    categories: 0,
    banks: 0,
    bill_series: 0,
    bills: 0,
    credit_cards: 0,
    card_invoices: 0,
    card_transactions: 0,
    fuel_logs: 0,
  };
}

export class StorageService {
  constructor(
    private readonly userDataDir: string,
    private readonly dbClient?: DatabaseClient,
  ) {}

  getDataDir(): string {
    return join(this.userDataDir, 'data');
  }

  getDatabasePath(): string {
    return join(this.getDataDir(), 'organizer-mom.db');
  }

  getBackupsDir(): string {
    return join(this.userDataDir, 'backups');
  }

  async ensureDirectories(): Promise<void> {
    await Promise.all([
      mkdir(this.getDataDir(), { recursive: true }),
      mkdir(this.getBackupsDir(), { recursive: true }),
    ]);
  }

  private async getFileSizeOrZero(filePath: string): Promise<number> {
    try {
      const fileStats = await stat(filePath);
      return fileStats.size;
    } catch (error) {
      if (isNodeErrorWithCode(error, 'ENOENT')) {
        return 0;
      }
      throw error;
    }
  }

  private countRecords(client: DatabaseClient): TableRecordCounts {
    const counts = createEmptyTableCounts();
    const sqlite = client.getSqlite();

    const tableRows = sqlite
      .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all();
    const existingTables = new Set(tableRows.map((row) => row.name));

    for (const tableName of TRACKED_TABLES) {
      if (!existingTables.has(tableName)) {
        counts[tableName] = 0;
        continue;
      }

      const row = sqlite
        .prepare<[], { count: number }>(`SELECT COUNT(*) AS count FROM "${tableName}"`)
        .get();
      counts[tableName] = row?.count ?? 0;
    }

    return counts;
  }

  private async readDiskSpace(): Promise<{
    freeDiskBytes: number | null;
    totalDiskBytes: number | null;
  }> {
    try {
      const stats = await statfs(this.getDataDir());
      const freeDiskBytes = stats.bavail * stats.bsize;
      const totalDiskBytes = stats.blocks * stats.bsize;
      return {
        freeDiskBytes: Number.isFinite(freeDiskBytes) ? freeDiskBytes : null,
        totalDiskBytes: Number.isFinite(totalDiskBytes) ? totalDiskBytes : null,
      };
    } catch {
      try {
        const stats = await statfs(this.userDataDir);
        const freeDiskBytes = stats.bavail * stats.bsize;
        const totalDiskBytes = stats.blocks * stats.bsize;
        return {
          freeDiskBytes: Number.isFinite(freeDiskBytes) ? freeDiskBytes : null,
          totalDiskBytes: Number.isFinite(totalDiskBytes) ? totalDiskBytes : null,
        };
      } catch {
        return {
          freeDiskBytes: null,
          totalDiskBytes: null,
        };
      }
    }
  }

  private async countAutoBackups(backupsDir: string): Promise<number> {
    try {
      const entries = await readdir(backupsDir);
      return entries.filter(
        (name) => name.startsWith(AUTO_BACKUP_PREFIX) && name.endsWith(AUTO_BACKUP_SUFFIX),
      ).length;
    } catch (error) {
      if (isNodeErrorWithCode(error, 'ENOENT')) {
        return 0;
      }
      throw error;
    }
  }

  async getStorageInfo(clientOverride?: DatabaseClient): Promise<StorageInfo> {
    const dbPath = this.getDatabasePath();
    const backupsDir = this.getBackupsDir();

    const [mainSize, walSize, shmSize, diskSpace, autoBackupCount] = await Promise.all([
      this.getFileSizeOrZero(dbPath),
      this.getFileSizeOrZero(`${dbPath}-wal`),
      this.getFileSizeOrZero(`${dbPath}-shm`),
      this.readDiskSpace(),
      this.countAutoBackups(backupsDir),
    ]);

    const dbSizeBytes = mainSize + walSize + shmSize;
    const client = clientOverride ?? this.dbClient;
    const tableCounts = client !== undefined ? this.countRecords(client) : createEmptyTableCounts();
    const totalRecords = TRACKED_TABLES.reduce((sum, tableName) => sum + tableCounts[tableName], 0);
    const lowDiskSpace =
      diskSpace.freeDiskBytes !== null &&
      diskSpace.freeDiskBytes < LOW_DISK_SPACE_THRESHOLD_BYTES;

    return {
      dbPath,
      backupsDir,
      dbSizeBytes,
      totalRecords,
      tableCounts,
      freeDiskBytes: diskSpace.freeDiskBytes,
      totalDiskBytes: diskSpace.totalDiskBytes,
      lowDiskSpace,
      autoBackupCount,
    };
  }
}
