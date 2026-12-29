import { mkdir, readdir, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { BackupResult } from '@shared/types';
import type { DatabaseClient } from '@main/infrastructure/db/database-client';
import type { StorageService } from './storage.service';

const AUTO_BACKUP_PREFIX = 'pre-migration-';
const AUTO_BACKUP_SUFFIX = '.db';

function sanitizeVersionTag(versionTag: string): string {
  const sanitized = versionTag
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return sanitized.length > 0 ? sanitized : 'unknown';
}

function isNodeErrorWithCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

export class BackupService {
  constructor(
    private readonly dbClient: DatabaseClient,
    private readonly storageService: StorageService,
  ) {}

  async createPreMigrationBackup(versionTag: string): Promise<BackupResult> {
    const backupsDir = this.storageService.getBackupsDir();
    await mkdir(backupsDir, { recursive: true });

    const createdAt = new Date().toISOString();
    const safeTag = sanitizeVersionTag(versionTag);
    const timestamp = createdAt.replace(/[:.]/g, '-');
    const fileName = `${AUTO_BACKUP_PREFIX}${safeTag}-${timestamp}${AUTO_BACKUP_SUFFIX}`;
    const targetPath = join(backupsDir, fileName);

    await this.dbClient.backupTo(targetPath);
    const fileStats = await stat(targetPath);

    return {
      filePath: targetPath,
      sizeBytes: fileStats.size,
      createdAt,
    };
  }

  async pruneOldAutoBackups(keepLast = 10): Promise<number> {
    const safeKeepLast = Math.max(0, Math.floor(keepLast));
    const backupsDir = this.storageService.getBackupsDir();

    let entries: string[];
    try {
      entries = await readdir(backupsDir);
    } catch (error) {
      if (isNodeErrorWithCode(error, 'ENOENT')) {
        return 0;
      }
      throw error;
    }

    const matchingNames = entries.filter(
      (name) => name.startsWith(AUTO_BACKUP_PREFIX) && name.endsWith(AUTO_BACKUP_SUFFIX),
    );

    if (matchingNames.length <= safeKeepLast) {
      return 0;
    }

    const filesWithStats = await Promise.all(
      matchingNames.map(async (name) => {
        const fullPath = join(backupsDir, name);
        const fileStats = await stat(fullPath);
        return {
          name,
          fullPath,
          mtimeMs: fileStats.mtimeMs,
        };
      }),
    );

    filesWithStats.sort((a, b) => {
      if (b.mtimeMs !== a.mtimeMs) {
        return b.mtimeMs - a.mtimeMs;
      }
      return b.name.localeCompare(a.name);
    });

    const filesToDelete = filesWithStats.slice(safeKeepLast);
    let removedCount = 0;

    for (const file of filesToDelete) {
      try {
        await unlink(file.fullPath);
        removedCount += 1;
      } catch (error) {
        if (!isNodeErrorWithCode(error, 'ENOENT')) {
          throw error;
        }
      }
    }

    return removedCount;
  }
}
