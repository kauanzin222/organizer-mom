import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc';
import { pingRequestSchema } from '@shared/schemas';
import type { MigrationReport } from '@shared/types';
import type { StorageService } from '@main/application/storage.service';
import type { SystemService } from '@main/application/system.service';
import type { DatabaseClient } from '@main/infrastructure/db/database-client';

export interface SystemIpcDeps {
  systemService: SystemService;
  dbClient: DatabaseClient;
  storageService: StorageService;
  getMigrationReport: () => MigrationReport | null;
}

export function registerSystemIpc(deps: SystemIpcDeps): void {
  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_APP_INFO, () => deps.systemService.getAppInfo());

  ipcMain.handle(IPC_CHANNELS.SYSTEM_PING, (_event, rawPayload: unknown) => {
    pingRequestSchema.parse(rawPayload ?? {});
    return deps.systemService.ping();
  });

  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_DB_HEALTH, () =>
    deps.dbClient.getHealth(deps.getMigrationReport()),
  );

  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_STORAGE_INFO, () =>
    deps.storageService.getStorageInfo(deps.dbClient),
  );
}
