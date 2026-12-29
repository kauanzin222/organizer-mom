export interface DatabaseHealth {
  status: 'ok' | 'error';
  sqliteVersion: string;
  journalMode: string;
  foreignKeysEnabled: boolean;
  appliedMigrationsCount: number;
  lastMigrationTag: string | null;
  preMigrationBackupPath: string | null;
}

export interface TableRecordCounts {
  groups: number;
  categories: number;
  banks: number;
  bill_series: number;
  bills: number;
  credit_cards: number;
  card_invoices: number;
  card_transactions: number;
  fuel_logs: number;
}

export interface StorageInfo {
  dbPath: string;
  backupsDir: string;
  dbSizeBytes: number;
  totalRecords: number;
  tableCounts: TableRecordCounts;
  freeDiskBytes: number | null;
  totalDiskBytes: number | null;
  lowDiskSpace: boolean;
  autoBackupCount: number;
}

export interface BackupResult {
  filePath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface MigrationReport {
  appliedCount: number;
  totalApplied: number;
  lastMigrationTag: string | null;
  backupCreated: BackupResult | null;
}
